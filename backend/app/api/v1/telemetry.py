"""Authenticated collection and global administrator reporting."""

import asyncio
import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import AuthenticatedUser, get_current_user
from app.db.session import get_db
from app.repositories.telemetry import TelemetryRepository
from app.schemas.error import ErrorResponse
from app.schemas.telemetry import (
    TelemetryDashboardEnvelope,
    TelemetryEvent,
    TelemetryPlatformFilter,
    TelemetryWindow,
)
from app.services.dependencies import get_editorial_authorization_service
from app.services.editorial_authorization import (
    EditorialAuthorizationService,
    authorization_context_for,
)
from app.services.telemetry import TelemetryDashboardService, record_usage_event

logger = logging.getLogger(__name__)
usage_router = APIRouter(tags=["Telemetry"])
admin_router = APIRouter(tags=["Telemetry"])
CurrentUser = Annotated[AuthenticatedUser, Depends(get_current_user)]
EditorialAuthorization = Annotated[
    EditorialAuthorizationService, Depends(get_editorial_authorization_service)
]


@usage_router.post(
    "/telemetry/events",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Registrar evento de uso agregado com consentimento",
    operation_id="telemetryEvents",
    responses={
        401: {"model": ErrorResponse, "description": "Sessão inválida ou ausente."},
        422: {"model": ErrorResponse, "description": "Evento ou rota pública inválidos."},
        429: {"model": ErrorResponse, "description": "Limite de eventos atingido."},
        500: {"model": ErrorResponse, "description": "Falha interna inesperada."},
        503: {"model": ErrorResponse, "description": "Telemetria indisponível."},
    },
)
async def record_usage(
    event: TelemetryEvent,
    request: Request,
    _current_user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Response:
    if request.app.state.settings.TELEMETRY_USAGE_ENABLED:
        try:
            async with asyncio.timeout(3):
                counted = await record_usage_event(TelemetryRepository(db), event)
        except (SQLAlchemyError, TimeoutError, OSError):
            logger.warning("Não foi possível confirmar um evento de uso agregado.")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Telemetria indisponível."
            ) from None
        if not counted:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Rota pública inválida.",
            )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@admin_router.get(
    "/admin/telemetry",
    response_model=TelemetryDashboardEnvelope,
    summary="Consultar telemetria agregada da plataforma",
    operation_id="adminTelemetry",
    responses={
        401: {"model": ErrorResponse, "description": "Sessão inválida ou ausente."},
        403: {"model": ErrorResponse, "description": "Acesso administrativo global exigido."},
        422: {"model": ErrorResponse, "description": "Filtros inválidos."},
        429: {"model": ErrorResponse, "description": "Limite de requisições atingido."},
        500: {"model": ErrorResponse, "description": "Falha interna inesperada."},
        503: {"model": ErrorResponse, "description": "Telemetria indisponível."},
    },
)
async def get_dashboard(
    current_user: CurrentUser,
    authorization: EditorialAuthorization,
    db: Annotated[AsyncSession, Depends(get_db)],
    days: TelemetryWindow = TelemetryWindow.WEEK,
    platform: TelemetryPlatformFilter = "all",
) -> TelemetryDashboardEnvelope:
    if current_user.is_anonymous:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso restrito.")

    context = authorization_context_for(current_user.id)
    authorization.require_global_scope(context)
    try:
        async with asyncio.timeout(5):
            await authorization.require_capability(context, "telemetry.read")
            dashboard = await TelemetryDashboardService(TelemetryRepository(db)).dashboard(
                days, platform
            )
    except (SQLAlchemyError, TimeoutError, OSError):
        logger.warning("A consulta de telemetria agregada não pôde ser concluída.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Telemetria indisponível."
        ) from None
    return TelemetryDashboardEnvelope(data=dashboard)
