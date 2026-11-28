"""Audit security and API integration tests."""

from uuid import uuid4, UUID

import pytest

from fastapi import HTTPException
from fastapi.testclient import TestClient

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import inquiries, pm_security
from app.main import app
from app.audit_models import AuditEvent
from app.audit_service import record_event
from app.audit_security import (
    audit_authentication,
    record_ai_completion,
)
from app.pm_security import PMPrincipal


PREFIX = "/api/v1/admin/audit/events"

HEADERS = {
    "Authorization": "Bearer isolated-test",
}


@pytest.fixture
def database(monkeypatch):

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    inquiries.Base.metadata.create_all(engine)

    monkeypatch.setattr(inquiries, "engine", engine)

    identity = uuid4()

    auth = {"role": "super_admin"}

    def verified_user(credentials):

        if credentials is None:
            raise HTTPException(401, "Sign-in required.")

        return {
            "id": str(identity),
            "app_metadata": {
                "sholit_role": auth["role"],
            },
        }

    monkeypatch.setattr(
        pm_security,
        "verified_user",
        verified_user,
    )

    principal = PMPrincipal(
        user_id=identity,
        role="super_admin",
    )

    with Session(engine) as session:

        for category, entity in (
            ("crm", "lead"),
            ("projects", "project"),
            ("ai", "business_insights"),
        ):

            record_event(
                session,
                category=category,
                action="created",
                entity_type=entity,
                entity_id=uuid4(),
                principal=principal,
            )

        session.commit()

    try:

        with TestClient(app) as client:

            yield client, engine, auth, identity

    finally:

        engine.dispose()


@pytest.mark.parametrize(
    "role",
    ["admin", "super_admin"],
)
def test_administrator_access(database, role):

    client, engine, auth, identity = database

    auth["role"] = role

    response = client.get(
        PREFIX,
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 3
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize(
    "role",
    [
        "employee",
        "support_manager",
        "customer",
        "content_editor",
        "hr_manager",
        "unknown",
    ],
)
def test_nonadministrator_denied(database, role):

    client, engine, auth, identity = database

    auth["role"] = role

    assert client.get(
        PREFIX,
        headers=HEADERS,
    ).status_code == 403


def test_missing_token(database):

    client, engine, auth, identity = database

    assert client.get(PREFIX).status_code == 401


def test_pagination(database):

    client, engine, auth, identity = database

    response = client.get(
        PREFIX,
        headers=HEADERS,
        params={"page_size": 2},
    )

    assert response.status_code == 200

    result = response.json()

    assert len(result["items"]) == 2
    assert result["total"] == 3
    assert result["has_next_page"] is True


@pytest.mark.parametrize(
    "category",
    ["crm", "projects", "ai"],
)
def test_category_filter(database, category):

    client, engine, auth, identity = database

    response = client.get(
        PREFIX,
        headers=HEADERS,
        params={"category": category},
    )

    assert response.status_code == 200

    result = response.json()

    assert result["total"] == 1
    assert result["items"][0]["category"] == category


@pytest.mark.parametrize(
    "params",
    [
        {"category": "invalid"},
        {"outcome": "invalid"},
        {"action": "invalid"},
        {"entity_type": "invalid"},
        {"actor_role": "invalid"},
        {"page": 0},
        {"page_size": 101},
        {"actor_id": "invalid"},
        {"start": "2026-01-01T10:00:00"},
        {
            "start": "2026-02-01T00:00:00Z",
            "end": "2026-01-01T00:00:00Z",
        },
    ],
)
def test_invalid_filters(database, params):

    client, engine, auth, identity = database

    assert client.get(
        PREFIX,
        headers=HEADERS,
        params=params,
    ).status_code == 422


def test_event_detail(database):

    client, engine, auth, identity = database

    with Session(engine) as session:

        identifier = session.scalar(
            select(AuditEvent.id).limit(1)
        )

    response = client.get(
        f"{PREFIX}/{identifier}",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["id"] == str(identifier)


def test_missing_event(database):

    client, engine, auth, identity = database

    assert client.get(
        f"{PREFIX}/{uuid4()}",
        headers=HEADERS,
    ).status_code == 404


def test_no_mutation_endpoints(database):

    client, engine, auth, identity = database

    identifier = uuid4()

    assert client.delete(
        f"{PREFIX}/{identifier}",
        headers=HEADERS,
    ).status_code == 405

    assert client.patch(
        f"{PREFIX}/{identifier}",
        headers=HEADERS,
        json={"outcome": "failure"},
    ).status_code == 405

    assert client.post(
        PREFIX,
        headers=HEADERS,
        json={},
    ).status_code == 405


def test_read_access_is_audited(database):

    client, engine, auth, identity = database

    response = client.get(
        PREFIX,
        headers=HEADERS,
    )

    assert response.status_code == 200

    with Session(engine) as session:

        event = session.scalar(
            select(AuditEvent).where(
                AuditEvent.category == "administration",
                AuditEvent.action == "viewed",
            )
        )

        assert event is not None
        assert event.actor_id == identity

        assert event.request_id == UUID(
            response.headers["x-request-id"]
        )


@pytest.mark.parametrize(
    "status,outcome",
    [
        (401, "denied"),
        (403, "denied"),
        (503, "failure"),
    ],
)
def test_authentication_audit(
    database,
    status,
    outcome,
):

    client, engine, auth, identity = database

    @audit_authentication
    def reject(credentials):

        raise HTTPException(
            status,
            "PRIVATE_ERROR_MESSAGE",
        )

    with pytest.raises(HTTPException):

        reject("PRIVATE_TOKEN")

    with Session(engine) as session:

        event = session.scalar(
            select(AuditEvent).where(
                AuditEvent.category == "authentication"
            )
        )

        assert event is not None
        assert event.outcome == outcome
        assert event.actor_id is None
        assert event.actor_role == "unknown"


def test_ai_completion_recorded(database):

    client, engine, auth, identity = database

    principal = PMPrincipal(
        user_id=identity,
        role="super_admin",
    )

    entity_id = uuid4()

    assert record_ai_completion(
        principal,
        "project",
        entity_id,
    ) is True

    with Session(engine) as session:

        event = session.scalar(
            select(AuditEvent).where(
                AuditEvent.action == "analysis_completed"
            )
        )

        assert event is not None
        assert event.entity_id == entity_id
        assert event.actor_id == identity
        assert event.category == "ai"


def test_response_has_no_sensitive_fields(database):

    client, engine, auth, identity = database

    response = client.get(
        PREFIX,
        headers=HEADERS,
    )

    assert response.status_code == 200

    expected = {
        "id", "actor_id", "actor_role",
        "category", "action", "entity_type",
        "entity_id", "outcome",
        "request_id", "created_at",
    }

    for event in response.json()["items"]:

        assert set(event) == expected
