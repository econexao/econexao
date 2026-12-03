"""Contract, privacy and aggregation checks for the telemetry slice."""

from datetime import UTC, datetime
from typing import Any
from unittest.mock import AsyncMock
from uuid import uuid4

from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from app.core import rate_limit
from app.core.config import Settings
from app.core.security import AuthenticatedUser, get_current_user
from app.db.session import get_db
from app.main import create_app
from app.repositories.telemetry import TelemetryRepository
from app.schemas.telemetry import TelemetryWindow
from app.services.dependencies import get_editorial_authorization_service
from app.services.editorial_authorization import EditorialAuthorizationService
from app.services.telemetry import TelemetryCollector, TelemetryDashboardService


def identity(*, is_anonymous: bool = False) -> AuthenticatedUser:
    return AuthenticatedUser(uuid4(), None, is_anonymous, "authenticated", {})


def test_usage_is_consent_gated_allowlisted_and_contains_no_user_data(monkeypatch: Any) -> None:
    app = create_app(Settings(APP_ENV="test", TELEMETRY_USAGE_ENABLED=True))
    user = identity(is_anonymous=True)
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_db] = lambda: None
    write_usage = AsyncMock(return_value=True)
    monkeypatch.setattr(TelemetryRepository, "write_usage", write_usage)
    route_id = uuid4()
    event = {
        "event_type": "route_detail_opened",
        "platform": "android",
        "consent_version": 1,
        "route_id": str(route_id),
    }
    client = TestClient(app)
    for invalid in (
        {**event, "latitude": -3.14159265},
        {**event, "private-query-value": "private-body-value"},
        {**event, "route_id": "a-private-url"},
        {**event, "route_id": None},
        {**event, "consent_version": 0},
        {**event, "consent_version": True},
        {**event, "event_type": "contact_website_clicked"},
        {**event, "platform": "ios"},
    ):
        response = client.post("/api/v1/telemetry/events", json=invalid)
        assert response.status_code == 422
        assert response.json()["error"]["details"] == []
        assert "private" not in response.text
    write_usage.assert_not_awaited()

    for _ in range(2):
        assert client.post("/api/v1/telemetry/events", json=event).status_code == 204
    assert client.post(
        "/api/v1/telemetry/events",
        json={"event_type": "contact_website_clicked", "platform": "web", "consent_version": 1},
    ).status_code == 204
    buckets = [call.args[0] for call in write_usage.await_args_list]
    assert [(key.event_type, key.route_id) for key in buckets] == [
        ("route_detail_opened", str(route_id)),
        ("route_detail_opened", str(route_id)),
        ("contact_website_clicked", ""),
    ]
    assert str(user.id) not in repr(write_usage.await_args_list)

    write_usage.return_value = False
    assert client.post("/api/v1/telemetry/events", json=event).status_code == 422
    write_usage.side_effect = SQLAlchemyError("private SQL parameters")
    response = client.post("/api/v1/telemetry/events", json=event)
    assert response.status_code == 503
    assert "private SQL" not in response.text


def test_usage_requires_authentication_and_is_off_by_default(monkeypatch: Any) -> None:
    app = create_app(Settings(APP_ENV="test"))
    client = TestClient(app)
    event = {"event_type": "contact_map_clicked", "platform": "web", "consent_version": 1}
    assert client.post("/api/v1/telemetry/events", json=event).status_code == 401
    app.dependency_overrides[get_current_user] = lambda: identity()
    write_usage = AsyncMock()
    monkeypatch.setattr(TelemetryRepository, "write_usage", write_usage)
    assert client.post("/api/v1/telemetry/events", json=event).status_code == 204
    write_usage.assert_not_awaited()


def test_unexpected_telemetry_errors_never_echo_or_log_exception(caplog: Any) -> None:
    app = create_app(Settings(APP_ENV="test"))

    def broken_authentication() -> AuthenticatedUser:
        raise RuntimeError("private-sql-parameters-and-location")

    app.dependency_overrides[get_current_user] = broken_authentication
    response = TestClient(app).post(
        "/api/v1/telemetry/events",
        json={"event_type": "contact_map_clicked", "platform": "web", "consent_version": 1},
    )
    assert response.status_code == 500
    assert "private-sql" not in response.text
    assert "private-sql" not in caplog.text


def test_ingest_has_a_separate_rate_limit_before_authentication(monkeypatch: Any) -> None:
    app = create_app(Settings(APP_ENV="test", TELEMETRY_USAGE_ENABLED=True))
    requested_limits: list[tuple[str, int, int]] = []

    def block(key: str, limit: int, window_seconds: int) -> tuple[bool, int, int, int]:
        requested_limits.append((key, limit, window_seconds))
        return True, limit, 0, 25

    monkeypatch.setattr(rate_limit.limiter, "check", block)
    response = TestClient(app).post("/api/v1/telemetry/events", json={})
    assert response.status_code == 429
    assert response.headers["retry-after"] == "25"
    key, limit, window_seconds = requested_limits[0]
    assert key.startswith("telemetry-events:")
    assert (limit, window_seconds) == (30, 60)


def test_http_metrics_use_template_and_count_429_and_500_without_health_checks() -> None:
    app = create_app(Settings(APP_ENV="test", TELEMETRY_HTTP_ENABLED=True))

    @app.get("/api/v1/_fixture/{value}")
    def fixture(value: str) -> str:
        if value == "limit":
            raise HTTPException(status_code=429)
        if value == "boom":
            raise RuntimeError("fixture error")
        return value

    client = TestClient(app, raise_server_exceptions=False)
    assert client.get("/api/v1/health/live").status_code == 200
    assert client.get("/api/v1/_fixture/private?latitude=-3.14").status_code == 200
    assert client.get("/api/v1/_fixture/limit").status_code == 429
    assert client.get("/api/v1/_fixture/boom").status_code == 500
    assert client.get("/api/v1/private-unmatched-uri").status_code == 404
    recorded = {(key.operation, key.status_class) for key in app.state.telemetry.http}
    assert recorded == {
        ("GET /api/v1/_fixture/{value}", 2),
        ("GET /api/v1/_fixture/{value}", 429),
        ("GET /api/v1/_fixture/{value}", 5),
        ("unmatched", 4),
    }


def test_dashboard_requires_global_capability_and_rejects_invalid_filters(monkeypatch: Any) -> None:
    app = create_app(Settings(APP_ENV="test"))
    client = TestClient(app)
    dashboard_path = "/api/v1/admin/telemetry"
    capabilities = AsyncMock()
    capabilities.capabilities_for.return_value = set()
    app.dependency_overrides[get_editorial_authorization_service] = lambda: (
        EditorialAuthorizationService(capabilities)
    )
    app.dependency_overrides[get_db] = lambda: None
    assert client.get(dashboard_path).status_code == 401
    app.dependency_overrides[get_current_user] = lambda: identity(is_anonymous=True)
    assert client.get(dashboard_path).status_code == 403
    app.dependency_overrides[get_current_user] = lambda: identity()
    assert client.get(dashboard_path).status_code == 403
    capabilities.capabilities_for.return_value = {"telemetry.read"}
    assert client.get(dashboard_path, headers={"X-Region-ID": str(uuid4())}).status_code == 403
    assert client.get(dashboard_path, params={"days": "45"}).status_code == 422
    assert client.get(dashboard_path, params={"platform": "ios"}).status_code == 422

    monkeypatch.setattr(TelemetryRepository, "database_ready", AsyncMock(return_value=True))
    monkeypatch.setattr(TelemetryRepository, "http_rollups", AsyncMock(return_value=[]))
    monkeypatch.setattr(TelemetryRepository, "usage_rollups", AsyncMock(return_value=[]))
    response = client.get(dashboard_path)
    assert response.status_code == 200
    assert response.headers["cache-control"].startswith("no-store")
    data = response.json()["data"]
    assert data["days"] == 7
    assert data["health"]["database_ready"] is True
    assert len(data["health"]["daily"]) == 7
    assert data["health"]["p95_ms"] is None
    assert data["usage"] == {"latest_at": None, "daily": [], "routes": [], "contacts": []}
    monkeypatch.setattr(TelemetryRepository, "http_rollups", AsyncMock(side_effect=SQLAlchemyError))
    assert client.get(dashboard_path).status_code == 503


async def test_rollups_compute_p95_from_weighted_histograms_and_group_public_route() -> None:
    now = datetime.now(UTC)
    day = now.date()
    route_id = uuid4()
    repository = AsyncMock(spec=TelemetryRepository)
    repository.database_ready.return_value = True
    repository.http_rollups.return_value = [
        {"day": group_day, "operation": operation, "status_class": status_class,
         "latency_bucket_ms": bucket, "count": count, "latest_at": now}
        for group_day, operation in ((None, None), (day, None), (None, "GET /api/v1/routes"))
        for status_class, bucket, count in ((2, 25, 94), (5, 250, 3), (429, 10, 3))
    ]
    repository.usage_rollups.return_value = [
        {"day": group_day, "event_type": event, "platform": "android", "route_id": route,
         "route_name": "Pindobal" if route else None, "count": count, "latest_at": now}
        for group_day, event, route, count in (
            (None, "route_detail_opened", str(route_id), 5),
            (None, "route_map_loaded", str(route_id), 3),
            (None, "contact_phone_clicked", "", 2),
            (day, "contact_phone_clicked", None, 2),
        )
    ]
    dashboard = await TelemetryDashboardService(repository).dashboard(
        TelemetryWindow.WEEK, "android"
    )
    assert dashboard.health.requests == 100
    assert dashboard.health.server_errors == 3
    assert dashboard.health.rate_limited == 3
    assert dashboard.health.p95_ms == 25
    assert dashboard.health.latest_at == now
    assert dashboard.health.daily[-1].requests == dashboard.health.operations[0].requests == 100
    assert dashboard.usage.latest_at == now
    assert len(dashboard.usage.routes) == 1
    assert dashboard.usage.routes[0].route_id == route_id
    assert dashboard.usage.routes[0].detail_opened == 5
    assert dashboard.usage.routes[0].map_loaded == 3
    assert dashboard.usage.contacts[0].channel == "phone"
    assert dashboard.usage.daily[0].count == 2
    assert repository.usage_rollups.await_args.args[-1] == "android"


async def test_collector_caps_cardinality_and_drops_unconfirmed_batches(monkeypatch: Any) -> None:
    from app.services import telemetry

    monkeypatch.setattr(telemetry, "MAX_PENDING_BUCKETS", 1)
    write_batch = AsyncMock(side_effect=SQLAlchemyError)
    monkeypatch.setattr(TelemetryRepository, "write_http_batch", write_batch)
    collector = TelemetryCollector()
    for timing in (60001, 120000):
        collector.record_http("GET /api/v1/fixture", 500, timing)
    collector.record_http("GET /api/v1/other", 200, 1)
    await collector.flush()
    await collector.flush()
    write_batch.assert_awaited_once()
    (http,) = write_batch.await_args.args
    assert len(http) == 1
    assert next(iter(http)).latency_bucket_ms == 60000
    assert next(iter(http.values())).count == 2
    assert not collector.http
