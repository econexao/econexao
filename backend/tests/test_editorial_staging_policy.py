"""Exercise both authorization layers for route self-publication in staging."""

import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException

from app.core.config import settings
from app.models.domain import EditorialResourceState, Route
from app.repositories.workflow_admin import WorkflowAdminRepository
from app.services.editorial_authorization import AuthorizationContext, EditorialAuthorizationService


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("environment", "resource_type", "allowed"),
    [
        ("staging", "route", True),
        ("production", "route", False),
        ("development", "route", False),
        ("test", "route", False),
        ("staging", "actor", False),
        ("staging", "origin", False),
    ],
)
async def test_author_publication_scope(monkeypatch, environment, resource_type, allowed):
    monkeypatch.setattr(settings, "APP_ENV", environment)
    actor_id = uuid.uuid4()
    resource_id = uuid.uuid4()
    state = EditorialResourceState(
        id=uuid.uuid4(),
        resource_type=resource_type,
        resource_id=resource_id,
        author_id=actor_id,
        status="review",
        version=2,
    )
    auth_repository = MagicMock()
    auth_repository.capabilities_for = AsyncMock(return_value={"content.publish"})
    auth = EditorialAuthorizationService(auth_repository)
    context = AuthorizationContext(actor_id)

    route = Route(id=resource_id, status="review")
    selection = MagicMock()
    selection.scalar_one_or_none.return_value = route
    db = MagicMock()
    db.execute = AsyncMock(return_value=selection)
    db.flush = AsyncMock()
    repository = WorkflowAdminRepository(db)
    monkeypatch.setattr(repository, "get_or_create_resource_state", AsyncMock(return_value=state))
    guard = AsyncMock(return_value=(True, "review", [], []))
    monkeypatch.setattr(repository, "get_publish_guard_status", guard)
    audit = AsyncMock()
    monkeypatch.setattr(repository, "log_action", audit)

    if not allowed:
        with pytest.raises(HTTPException) as denied:
            await auth.authorize_transition(context, state, "published")
        assert denied.value.status_code == 403
        with pytest.raises(PermissionError):
            await repository.transition_resource_state(
                resource_type, resource_id, "published", actor_id, expected_version=2
            )
        guard.assert_not_awaited()
        audit.assert_not_awaited()
        return

    auth_repository.capabilities_for.return_value = set()
    with pytest.raises(HTTPException) as denied:
        await auth.authorize_transition(context, state, "published")
    assert denied.value.status_code == 403
    auth_repository.capabilities_for.return_value = {"content.publish"}
    assert await auth.authorize_transition(context, state, "published") == "content.publish"

    guard.return_value = (False, "review", ["Capa pendente"], [])
    with pytest.raises(ValueError, match="Capa pendente"):
        await repository.transition_resource_state(
            resource_type, resource_id, "published", actor_id, expected_version=2
        )
    assert state.status == "review"
    audit.assert_not_awaited()
    guard.return_value = (True, "review", [], [])
    await repository.transition_resource_state(
        resource_type, resource_id, "published", actor_id, expected_version=2
    )
    assert state.published_by == actor_id
    assert route.status == "active"
    audit.assert_awaited_once()
