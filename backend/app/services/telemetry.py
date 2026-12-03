"""Best-effort collection and dashboard rollups without user identifiers."""

import asyncio
import logging
from bisect import bisect_left
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from sqlalchemy.exc import SQLAlchemyError

from app.db.session import AsyncSessionLocal
from app.repositories.telemetry import BucketCount, HttpBucket, TelemetryRepository, UsageBucket
from app.schemas.telemetry import (
    CONTACT_CHANNELS,
    TelemetryContactUsage,
    TelemetryDashboard,
    TelemetryEvent,
    TelemetryHealth,
    TelemetryHealthDay,
    TelemetryHttpTotals,
    TelemetryOperation,
    TelemetryPlatform,
    TelemetryPlatformFilter,
    TelemetryRouteUsage,
    TelemetryUsage,
    TelemetryUsageDay,
    TelemetryWindow,
)

logger = logging.getLogger(__name__)

LATENCY_BUCKETS_MS = (10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 30000, 60000)
FLUSH_INTERVAL_SECONDS = 5
FLUSH_TIMEOUT_SECONDS = 4
MAX_PENDING_BUCKETS = 2048

USAGE_PATH = "/api/v1/telemetry/events"
DASHBOARD_PATH = "/api/v1/admin/telemetry"


def is_telemetry_path(path: str) -> bool:
    return path.rstrip("/") in (USAGE_PATH, DASHBOARD_PATH)


class TelemetryCollector:
    """Batch counters on the event loop and flush using a separate DB transaction."""

    def __init__(self) -> None:
        self.http: dict[HttpBucket, BucketCount] = {}

    def record_http(self, operation: str, status_code: int, elapsed_ms: float) -> None:
        status_class = 429 if status_code == 429 else status_code // 100
        if status_class not in (2, 3, 4, 5, 429):
            return
        observed_at = datetime.now(UTC)
        position = min(bisect_left(LATENCY_BUCKETS_MS, elapsed_ms), len(LATENCY_BUCKETS_MS) - 1)
        key = HttpBucket(observed_at.date(), operation, status_class, LATENCY_BUCKETS_MS[position])
        if key in self.http:
            self.http[key].count += 1
            self.http[key].updated_at = max(self.http[key].updated_at, observed_at)
        elif len(self.http) < MAX_PENDING_BUCKETS:
            self.http[key] = BucketCount(count=1, updated_at=observed_at)

    async def flush(self) -> None:
        if not self.http:
            return
        http, self.http = self.http, {}
        try:
            async with asyncio.timeout(FLUSH_TIMEOUT_SECONDS), AsyncSessionLocal.begin() as db:
                await TelemetryRepository(db).write_http_batch(http)
        except (SQLAlchemyError, TimeoutError, OSError):
            # A failed commit may have reached the DB. Retrying can double count.
            logger.warning("Uma remessa de telemetria não pôde ser confirmada.")

    async def run(self, stop: asyncio.Event) -> None:
        while not stop.is_set():
            try:
                await asyncio.wait_for(stop.wait(), timeout=FLUSH_INTERVAL_SECONDS)
            except TimeoutError:
                pass
            await self.flush()


async def record_usage_event(repository: TelemetryRepository, event: TelemetryEvent) -> bool:
    observed_at = datetime.now(UTC)
    key = UsageBucket(
        observed_at.date(), event.event_type, event.platform, str(event.route_id or "")
    )
    return await repository.write_usage(key, observed_at)


@dataclass(slots=True)
class Histogram:
    counts: Counter[int] = field(default_factory=Counter)
    server_errors: int = 0
    rate_limited: int = 0
    latest_at: datetime | None = None

    def add(self, status_class: int, bucket: int, count: int, latest_at: datetime) -> None:
        self.counts[bucket] += count
        if status_class == 5:
            self.server_errors += count
        if status_class == 429:
            self.rate_limited += count
        if self.latest_at is None or latest_at > self.latest_at:
            self.latest_at = latest_at

    def totals(self) -> TelemetryHttpTotals:
        requests = self.counts.total()
        rank = (requests * 95 + 99) // 100
        cumulative = 0
        p95 = None
        for bucket, count in sorted(self.counts.items()):
            cumulative += count
            if cumulative >= rank:
                p95 = bucket
                break
        return TelemetryHttpTotals(
            requests=requests, server_errors=self.server_errors,
            rate_limited=self.rate_limited, p95_ms=p95,
        )


class TelemetryDashboardService:
    def __init__(self, repository: TelemetryRepository) -> None:
        self.repository = repository

    async def dashboard(
        self, days: TelemetryWindow, platform: TelemetryPlatformFilter
    ) -> TelemetryDashboard:
        now = datetime.now(UTC)
        end_day = now.date()
        start_day = end_day - timedelta(days=days - 1)
        database_ready = await self.repository.database_ready()
        return TelemetryDashboard(
            generated_at=now,
            days=days,
            health=await self._health(start_day, end_day, database_ready=database_ready),
            usage=await self._usage(start_day, end_day, platform),
        )

    async def _health(
        self, start_day: date, end_day: date, *, database_ready: bool
    ) -> TelemetryHealth:
        totals = Histogram()
        by_day: dict[date, Histogram] = defaultdict(Histogram)
        by_operation: dict[str, Histogram] = defaultdict(Histogram)
        for row in await self.repository.http_rollups(start_day, end_day):
            histogram = totals
            if row["day"] is not None:
                histogram = by_day[row["day"]]
            elif row["operation"] is not None:
                histogram = by_operation[row["operation"]]
            histogram.add(row["status_class"], row["latency_bucket_ms"], int(row["count"]),
                          row["latest_at"])

        days = (start_day + timedelta(days=i) for i in range((end_day - start_day).days + 1))
        return TelemetryHealth(
            **totals.totals().model_dump(),
            database_ready=database_ready,
            latest_at=totals.latest_at,
            daily=[
                TelemetryHealthDay(date=day, **by_day[day].totals().model_dump()) for day in days
            ],
            operations=sorted(
                (
                    TelemetryOperation(operation=operation, **histogram.totals().model_dump())
                    for operation, histogram in by_operation.items()
                ),
                key=lambda item: (-item.server_errors, -item.requests, item.operation),
            ),
        )

    async def _usage(
        self, start_day: date, end_day: date, platform: TelemetryPlatformFilter
    ) -> TelemetryUsage:
        daily: list[TelemetryUsageDay] = []
        routes: dict[tuple[UUID, TelemetryPlatform], TelemetryRouteUsage] = {}
        contacts: list[TelemetryContactUsage] = []
        latest_at: datetime | None = None
        for row in await self.repository.usage_rollups(start_day, end_day, platform):
            if latest_at is None or row["latest_at"] > latest_at:
                latest_at = row["latest_at"]
            event = row["event_type"]
            count = int(row["count"])
            if row["day"] is not None:
                daily.append(
                    TelemetryUsageDay(
                        date=row["day"], event_type=event, platform=row["platform"], count=count
                    )
                )
            elif event in CONTACT_CHANNELS:
                contacts.append(
                    TelemetryContactUsage(
                        channel=CONTACT_CHANNELS[event], platform=row["platform"], count=count
                    )
                )
            else:
                route_id = UUID(row["route_id"])
                key = (route_id, row["platform"])
                if key not in routes:
                    routes[key] = TelemetryRouteUsage(
                        route_id=route_id, platform=row["platform"],
                        route_name=row["route_name"] or "Rota indisponível",
                    )
                if event == "route_detail_opened":
                    routes[key].detail_opened = count
                else:
                    routes[key].map_loaded = count

        return TelemetryUsage(
            latest_at=latest_at,
            daily=sorted(daily, key=lambda row: (row.date, row.platform, row.event_type)),
            routes=sorted(
                routes.values(),
                key=lambda row: (
                    -row.detail_opened, -row.map_loaded, row.route_name, row.platform, row.route_id
                ),
            ),
            contacts=sorted(contacts, key=lambda row: (row.channel, row.platform)),
        )
