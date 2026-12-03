"""Validated inputs and aggregate output for the operations dashboard."""

from datetime import date, datetime
from enum import IntEnum
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, field_validator, model_validator

TelemetryPlatform = Literal["web", "android"]
TelemetryPlatformFilter = Literal["all", "web", "android"]
TelemetryEventType = Literal[
    "route_detail_opened",
    "route_map_loaded",
    "contact_phone_clicked",
    "contact_website_clicked",
    "contact_map_clicked",
]
TelemetryContactChannel = Literal["phone", "website", "map"]

CONTACT_CHANNELS: dict[TelemetryEventType, TelemetryContactChannel] = {
    "contact_phone_clicked": "phone",
    "contact_website_clicked": "website",
    "contact_map_clicked": "map",
}


class TelemetryWindow(IntEnum):
    WEEK = 7
    MONTH = 30
    QUARTER = 90


class TelemetryEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event_type: TelemetryEventType
    platform: TelemetryPlatform
    consent_version: Literal[1]
    route_id: UUID | None = None

    @field_validator("consent_version", mode="before")
    @classmethod
    def version_is_integer(cls, value: object) -> object:
        if type(value) is not int:
            raise ValueError("Versão de consentimento inválida.")
        return value

    @model_validator(mode="after")
    def route_id_matches_event(self) -> Self:
        is_route_event = self.event_type not in CONTACT_CHANNELS
        if is_route_event != (self.route_id is not None):
            raise ValueError("Identificador de rota incompatível com o tipo de evento.")
        return self


class TelemetryHttpTotals(BaseModel):
    requests: int
    server_errors: int
    rate_limited: int
    p95_ms: int | None


class TelemetryHealthDay(TelemetryHttpTotals):
    date: date


class TelemetryOperation(TelemetryHttpTotals):
    operation: str


class TelemetryHealth(TelemetryHttpTotals):
    database_ready: bool
    latest_at: datetime | None
    daily: list[TelemetryHealthDay]
    operations: list[TelemetryOperation]


class TelemetryUsageDay(BaseModel):
    date: date
    platform: TelemetryPlatform
    event_type: TelemetryEventType
    count: int


class TelemetryRouteUsage(BaseModel):
    route_id: UUID
    route_name: str
    platform: TelemetryPlatform
    detail_opened: int = 0
    map_loaded: int = 0


class TelemetryContactUsage(BaseModel):
    channel: TelemetryContactChannel
    platform: TelemetryPlatform
    count: int


class TelemetryUsage(BaseModel):
    latest_at: datetime | None
    daily: list[TelemetryUsageDay]
    routes: list[TelemetryRouteUsage]
    contacts: list[TelemetryContactUsage]


class TelemetryDashboard(BaseModel):
    generated_at: datetime
    days: TelemetryWindow
    health: TelemetryHealth
    usage: TelemetryUsage


class TelemetryDashboardEnvelope(BaseModel):
    data: TelemetryDashboard
