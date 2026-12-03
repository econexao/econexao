"""Storage and rollups for daily aggregate telemetry."""

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, NamedTuple

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.telemetry import TelemetryEventType, TelemetryPlatform, TelemetryPlatformFilter


class HttpBucket(NamedTuple):
    day: date
    operation: str
    status_class: int
    latency_bucket_ms: int


class UsageBucket(NamedTuple):
    day: date
    event_type: TelemetryEventType
    platform: TelemetryPlatform
    route_id: str


@dataclass(slots=True)
class BucketCount:
    count: int
    updated_at: datetime


HTTP_UPSERT = text("""
    INSERT INTO app_private.telemetry_http_daily AS existing
        (day, operation, status_class, latency_bucket_ms, count, updated_at)
    VALUES (:day, :operation, :status_class, :latency_bucket_ms, :count, :updated_at)
    ON CONFLICT (day, operation, status_class, latency_bucket_ms)
    DO UPDATE SET count = existing.count + EXCLUDED.count,
                  updated_at = greatest(existing.updated_at, EXCLUDED.updated_at)
""")

USAGE_UPSERT = text("""
    INSERT INTO app_private.telemetry_usage_daily AS existing
        (day, event_type, platform, route_id, count, updated_at)
    SELECT :day, :event_type, :platform, :route_id, 1, :updated_at
    WHERE :route_id = '' OR EXISTS (
        SELECT 1 FROM app_private.routes
        WHERE id = CAST(NULLIF(:route_id, '') AS uuid)
          AND deleted_at IS NULL AND status = 'active'
    )
    ON CONFLICT (day, event_type, platform, route_id)
    DO UPDATE SET count = existing.count + 1,
                  updated_at = greatest(existing.updated_at, EXCLUDED.updated_at)
    RETURNING 1
""")

HTTP_ROLLUPS = text("""
    SELECT day, operation, status_class, latency_bucket_ms,
           sum(count) AS count, max(updated_at) AS latest_at
    FROM app_private.telemetry_http_daily
    WHERE day BETWEEN :start_day AND :end_day
    GROUP BY GROUPING SETS (
        (day, status_class, latency_bucket_ms),
        (operation, status_class, latency_bucket_ms),
        (status_class, latency_bucket_ms)
    )
""")

USAGE_ROLLUPS = text("""
    WITH rollup AS (
        SELECT day, event_type, platform, route_id,
               sum(count) AS count, max(updated_at) AS latest_at
        FROM app_private.telemetry_usage_daily
        WHERE day BETWEEN :start_day AND :end_day
          AND (:platform = 'all' OR platform = :platform)
        GROUP BY GROUPING SETS ((day, event_type, platform), (event_type, platform, route_id))
    )
    SELECT rollup.*, routes.title AS route_name
    FROM rollup
    LEFT JOIN app_private.routes ON routes.id = CAST(NULLIF(rollup.route_id, '') AS uuid)
""")


class TelemetryRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def write_http_batch(self, http: Mapping[HttpBucket, BucketCount]) -> None:
        # Acquire upsert locks in the same order across workers.
        await self.db.execute(
            HTTP_UPSERT,
            [
                {**key._asdict(), "count": value.count, "updated_at": value.updated_at}
                for key, value in sorted(http.items())
            ],
        )

    async def write_usage(self, bucket: UsageBucket, observed_at: datetime) -> bool:
        counted = await self.db.scalar(
            USAGE_UPSERT, {**bucket._asdict(), "updated_at": observed_at}
        )
        if counted:
            await self.db.commit()
        return bool(counted)

    async def database_ready(self) -> bool:
        return bool(
            await self.db.scalar(
                text("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis')")
            )
        )

    async def http_rollups(self, start_day: date, end_day: date) -> list[Mapping[str, Any]]:
        result = await self.db.execute(HTTP_ROLLUPS, {"start_day": start_day, "end_day": end_day})
        return [dict(row) for row in result.mappings()]

    async def usage_rollups(
        self, start_day: date, end_day: date, platform: TelemetryPlatformFilter
    ) -> list[Mapping[str, Any]]:
        result = await self.db.execute(
            USAGE_ROLLUPS, {"start_day": start_day, "end_day": end_day, "platform": platform}
        )
        return [dict(row) for row in result.mappings()]
