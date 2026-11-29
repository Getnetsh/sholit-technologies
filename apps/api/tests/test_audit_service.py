"""Transactional audit recording and integration tests."""

from datetime import datetime, timezone
from uuid import uuid4

import pytest

from fastapi.testclient import TestClient

from sqlalchemy import create_engine, select, func
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import inquiries
from app.main import app
from app.audit_models import AuditEvent
from app.audit_service import record_event, request_identity
from app.crm_security import CRMPrincipal
from app.crm_service import capture_submission
from app.crm_models import Lead
from app.pm_security import PMPrincipal
from app.pm_service import create_project
from app.pm_schemas import ProjectCreate
from app.pm_models import ManagedProject


@pytest.fixture
def database(monkeypatch):

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    inquiries.Base.metadata.create_all(engine)

    monkeypatch.setattr(inquiries, "engine", engine)

    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def principal():

    return CRMPrincipal(
        user_id=uuid4(),
        role="super_admin",
    )


def count(session, model):

    return session.scalar(
        select(func.count()).select_from(model)
    )


def record(session, principal=None, **changes):

    values = {
        "category": "crm",
        "action": "created",
        "entity_type": "lead",
        "entity_id": uuid4(),
        "principal": principal,
    }

    values.update(changes)

    return record_event(session, **values)


def test_verified_actor_recorded(database, principal):

    with Session(database) as session:

        event = record(session, principal)

        session.commit()

        assert event.actor_id == principal.user_id
        assert event.actor_role == "super_admin"
        assert event.outcome == "success"


def test_system_actor(database):

    with Session(database) as session:

        event = record(session)

        session.commit()

        assert event.actor_id is None
        assert event.actor_role == "system"


def test_caller_owns_transaction(database, principal):

    with Session(database) as session:

        record(session, principal)

        session.flush()

        assert count(session, AuditEvent) == 1

        session.rollback()

    with Session(database) as session:

        assert count(session, AuditEvent) == 0


@pytest.mark.parametrize(
    "changes",
    [
        {"category": "invalid"},
        {"action": "invalid"},
        {"entity_type": "invalid"},
        {"outcome": "invalid"},
        {"entity_id": "not-a-uuid"},
        {"request_id": "not-a-uuid"},
        {"actor_role": "admin"},
    ],
)
def test_invalid_event_rejected(database, changes):

    with Session(database) as session:

        with pytest.raises(ValueError):

            record(session, **changes)

        assert count(session, AuditEvent) == 0


def test_conflicting_actor_rejected(database, principal):

    with Session(database) as session:

        with pytest.raises(ValueError):

            record(
                session,
                principal,
                actor_role="system",
            )


def test_request_correlation(database, principal):

    request_id = uuid4()

    token = request_identity.set(request_id)

    try:

        with Session(database) as session:

            first = record(session, principal)
            second = record(session, principal)

            session.commit()

            assert first.request_id == request_id
            assert second.request_id == request_id

    finally:

        request_identity.reset(token)


def test_session_correlation(database, principal):

    with Session(database) as session:

        first = record(session, principal)
        second = record(session, principal)

        session.commit()

        assert first.request_id == second.request_id


def test_website_inquiry_audited(database):

    with Session(database) as session:

        submission = inquiries.Submission(
            created_at=datetime.now(timezone.utc),
            kind="contact",
            details={
                "name": "Fictional Customer",
                "email": "fictional@example.com",
                "subject": "Test contact",
                "message": "Test message",
            },
        )

        session.add(submission)

        lead = capture_submission(session, submission)

        assert lead is not None

        session.flush()

        events = session.scalars(
            select(AuditEvent)
        ).all()

        assert len(events) == 2

        assert {event.entity_type for event in events} == {
            "lead", "customer"
        }

        assert all(
            event.actor_role == "system"
            for event in events
        )

        capture_submission(session, submission)

        session.flush()

        assert count(session, AuditEvent) == 2

        session.commit()


def test_project_audit_committed(database, principal):

    actor = PMPrincipal(
        user_id=principal.user_id,
        role=principal.role,
    )

    with Session(database) as session:

        project = create_project(
            session,
            ProjectCreate(name="Audit test project"),
            actor,
        )

        identifier = project.id

        session.commit()

        audit = session.scalar(
            select(AuditEvent)
        )

        assert audit.entity_id == identifier
        assert audit.category == "projects"
        assert audit.action == "created"

        assert count(session, ManagedProject) == 1


def test_project_and_audit_rollback(database, principal):

    actor = PMPrincipal(
        user_id=principal.user_id,
        role=principal.role,
    )

    with Session(database) as session:

        create_project(
            session,
            ProjectCreate(name="Rollback project"),
            actor,
        )

        session.flush()

        assert count(session, ManagedProject) == 1
        assert count(session, AuditEvent) == 1

        session.rollback()

    with Session(database) as session:

        assert count(session, ManagedProject) == 0
        assert count(session, AuditEvent) == 0


def test_crm_api_audit(database, principal, monkeypatch):

    from app import crm_security

    def verified_user(credentials):

        return {
            "id": str(principal.user_id),
            "app_metadata": {
                "sholit_role": principal.role,
            },
        }

    monkeypatch.setattr(
        crm_security,
        "verified_user",
        verified_user,
    )

    headers = {
        "Authorization": "Bearer isolated-test",
        "X-Request-ID": "untrusted-client-value",
    }

    with TestClient(app) as client:

        response = client.post(
            "/api/v1/admin/crm/leads",
            headers=headers,
            json={"title": "Audited lead"},
        )

        assert response.status_code == 201, response.text

        identifier = response.json()["id"]

        generated_request = response.headers["x-request-id"]

        assert generated_request != "untrusted-client-value"

        response = client.patch(
            f"/api/v1/admin/crm/leads/{identifier}",
            headers=headers,
            json={"status": "contacted"},
        )

        assert response.status_code == 200

        response = client.patch(
            f"/api/v1/admin/crm/leads/{identifier}",
            headers=headers,
            json={"status": "contacted"},
        )

        assert response.status_code == 200

    with Session(database) as session:

        events = session.scalars(
            select(AuditEvent)
            .order_by(AuditEvent.created_at)
        ).all()

        assert len(events) == 2

        assert events[0].action == "created"
        assert events[1].action == "status_changed"

        assert str(events[0].request_id) == generated_request

        assert all(
            event.actor_id == principal.user_id
            for event in events
        )

        assert count(session, Lead) == 1
