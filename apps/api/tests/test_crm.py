from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import admin, inquiries
from app.crm_models import Customer, Lead, LeadActivity
from app.main import app


PREFIX = "/api/v1/admin/crm"

HEADERS = {
    "Authorization": "Bearer isolated-crm-token",
}


class AuthResponse:
    def __init__(self, role, identity):
        self.status_code = 200
        self.role = role
        self.identity = identity

    def raise_for_status(self):
        pass

    def json(self):
        return {
            "id": str(self.identity),
            "app_metadata": {
                "sholit_role": self.role,
            },
            "user_metadata": {
                "sholit_role": "super_admin",
            },
        }


@pytest.fixture
def crm_database(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    inquiries.Base.metadata.create_all(engine)

    monkeypatch.setattr(inquiries, "engine", engine)

    identity = uuid4()

    monkeypatch.setenv(
        "SUPABASE_URL",
        "https://isolated.example.com",
    )

    monkeypatch.setenv(
        "SUPABASE_PUBLISHABLE_KEY",
        "isolated-test-key",
    )

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            "super_admin",
            identity,
        ),
    )

    now = datetime.now(timezone.utc)

    with Session(engine) as session:
        customer = Customer(
            name="Acme Test Customer",
            email="acme@example.com",
            company="Acme Software",
        )

        session.add(customer)
        session.flush()

        submission = inquiries.Submission(
            kind="contact",
            details={
                "name": customer.name,
                "email": customer.email,
                "internal_test_marker": "private-source-value",
            },
            created_at=now,
        )

        session.add(submission)
        session.flush()

        new = Lead(
            title="Enterprise platform",
            customer_id=customer.id,
            submission_id=submission.id,
            status="new",
            priority="high",
            created_at=now,
            next_follow_up_at=now - timedelta(days=1),
        )

        qualified = Lead(
            title="API integration",
            customer_id=customer.id,
            status="qualified",
            priority="medium",
            assigned_to=identity,
            created_at=now - timedelta(days=1),
            next_follow_up_at=now + timedelta(days=2),
        )

        won = Lead(
            title="Completed opportunity",
            customer_id=customer.id,
            status="won",
            priority="low",
            created_at=now - timedelta(days=2),
            next_follow_up_at=now - timedelta(days=3),
        )

        lost = Lead(
            title="Discount 100% offer",
            status="lost",
            priority="low",
            created_at=now - timedelta(days=3),
        )

        session.add_all([new, qualified, won, lost])
        session.flush()

        activity = LeadActivity(
            lead_id=new.id,
            activity_type="created",
            description="Lead created.",
        )

        session.add(activity)
        session.flush()

        ids = {
            "customer": str(customer.id),
            "new": str(new.id),
            "qualified": str(qualified.id),
            "won": str(won.id),
            "lost": str(lost.id),
            "identity": str(identity),
            "activity": str(activity.id),
        }

        session.commit()

    try:
        with TestClient(app) as client:
            yield client, ids
    finally:
        engine.dispose()


@pytest.mark.parametrize("role", [
    "super_admin",
    "admin",
    "support_manager",
])
def test_allowed_roles(crm_database, monkeypatch, role):
    client, ids = crm_database

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("role", [
    "content_editor",
    "hr_manager",
    "customer",
    "employee",
    "unknown",
    "",
])
def test_restricted_roles(crm_database, monkeypatch, role):
    client, ids = crm_database

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
    )

    assert response.status_code == 403


@pytest.mark.parametrize("path", [
    "/leads",
    "/customers",
    "/summary",
])
def test_missing_token(crm_database, path):
    client, _ = crm_database

    response = client.get(PREFIX + path)

    assert response.status_code == 401


def test_lead_pagination(crm_database):
    client, ids = crm_database

    first = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"page": 1, "page_size": 2},
    )

    assert first.status_code == 200

    result = first.json()

    assert result["total"] == 4
    assert result["has_next_page"] is True

    assert [item["id"] for item in result["items"]] == [
        ids["new"],
        ids["qualified"],
    ]

    second = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"page": 2, "page_size": 2},
    ).json()

    assert second["has_next_page"] is False

    assert [item["id"] for item in second["items"]] == [
        ids["won"],
        ids["lost"],
    ]


def test_lead_status_filter(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"status": "qualified"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["id"] == ids["qualified"]


def test_lead_priority_filter(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"priority": "high"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["id"] == ids["new"]


def test_customer_filter(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"customer_id": ids["customer"]},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 3


def test_staff_assignment_filter(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"assigned_to": ids["identity"]},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1


def test_unassigned_filter(crm_database):
    client, _ = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"unassigned": "true"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 3


def test_conflicting_assignment_filters(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={
            "assigned_to": ids["identity"],
            "unassigned": "true",
        },
    )

    assert response.status_code == 422


@pytest.mark.parametrize("params", [
    {"page": 0},
    {"page_size": 101},
    {"status": "invalid"},
    {"priority": "invalid"},
    {"customer_id": "invalid-uuid"},
])
def test_invalid_filters(crm_database, params):
    client, _ = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params=params,
    )

    assert response.status_code == 422


def test_search_by_lead_title(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"search": "ENTERPRISE"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["id"] == ids["new"]


def test_search_by_customer(crm_database):
    client, _ = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"search": "acme@example.com"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 3


def test_literal_wildcard_search(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"search": "%"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["id"] == ids["lost"]


def test_lead_details(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
    )

    assert response.status_code == 200

    result = response.json()

    assert result["source_kind"] == "contact"
    assert result["customer"]["id"] == ids["customer"]
    assert result["customer"]["email"] == "acme@example.com"

    assert "private-source-value" not in response.text
    assert "internal_test_marker" not in response.text


def test_manual_lead_details(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads/" + ids["qualified"],
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["source_kind"] is None


def test_missing_lead(crm_database):
    client, _ = crm_database

    response = client.get(
        PREFIX + "/leads/" + str(uuid4()),
        headers=HEADERS,
    )

    assert response.status_code == 404


def test_customer_list(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/customers",
        headers=HEADERS,
        params={"search": "Acme"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["id"] == ids["customer"]


def test_customer_details(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/customers/" + ids["customer"],
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["email"] == "acme@example.com"


def test_missing_customer(crm_database):
    client, _ = crm_database

    response = client.get(
        PREFIX + "/customers/" + str(uuid4()),
        headers=HEADERS,
    )

    assert response.status_code == 404


def test_activity_history(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["id"] == ids["activity"]


def test_activity_isolation(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads/" + ids["qualified"] + "/activities",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["items"] == []


def test_pipeline_summary(crm_database):
    client, _ = crm_database

    response = client.get(
        PREFIX + "/summary",
        headers=HEADERS,
    )

    assert response.status_code == 200

    result = response.json()

    assert result["total_leads"] == 4
    assert result["total_customers"] == 1
    assert result["open_leads"] == 2
    assert result["won_leads"] == 1
    assert result["lost_leads"] == 1
    assert result["unassigned_leads"] == 3
    assert result["overdue_follow_ups"] == 1
    assert result["conversion_rate"] == 25.0
    assert result["timezone"] == "UTC"

    assert result["pipeline"] == {
        "new": 1,
        "contacted": 0,
        "qualified": 1,
        "proposal_sent": 0,
        "negotiation": 0,
        "won": 1,
        "lost": 1,
    }


def test_storage_failure(crm_database, monkeypatch):
    client, _ = crm_database

    def fail_session(*args, **kwargs):
        raise SQLAlchemyError("Private database error")

    monkeypatch.setattr(
        "app.crm.Session",
        fail_session,
    )

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
    )

    assert response.status_code == 503
    assert "Private database error" not in response.text


def test_create_manual_lead(crm_database):
    client, ids = crm_database

    response = client.post(
        PREFIX + "/leads",
        headers=HEADERS,
        json={
            "title": "New software opportunity",
            "customer_id": ids["customer"],
            "priority": "high",
        },
    )

    assert response.status_code == 201
    assert response.headers["cache-control"] == "no-store"

    result = response.json()

    assert result["title"] == "New software opportunity"
    assert result["status"] == "new"
    assert result["priority"] == "high"
    assert result["submission_id"] is None
    assert result["assigned_to"] is None
    assert result["customer_id"] == ids["customer"]
    assert result["source_kind"] is None

    history = client.get(
        PREFIX + "/leads/" + result["id"] + "/activities",
        headers=HEADERS,
    )

    assert history.status_code == 200
    assert history.json()["total"] == 1

    activity = history.json()["items"][0]

    assert activity["activity_type"] == "created"
    assert activity["actor_id"] == ids["identity"]


def test_create_lead_with_new_customer(crm_database):
    client, _ = crm_database

    response = client.post(
        PREFIX + "/leads",
        headers=HEADERS,
        json={
            "title": "New enterprise application",
            "customer": {
                "name": "New Test Customer",
                "email": "new@example.com",
                "company": "Test Company",
            },
        },
    )

    assert response.status_code == 201

    result = response.json()

    assert result["customer"]["name"] == "New Test Customer"
    assert result["customer"]["email"] == "new@example.com"
    assert result["customer_id"] == result["customer"]["id"]
    assert result["priority"] == "medium"

    customers = client.get(
        PREFIX + "/customers",
        headers=HEADERS,
    )

    assert customers.json()["total"] == 2


def test_create_lead_without_customer(crm_database):
    client, _ = crm_database

    response = client.post(
        PREFIX + "/leads",
        headers=HEADERS,
        json={
            "title": "Unqualified business opportunity",
        },
    )

    assert response.status_code == 201

    result = response.json()

    assert result["customer"] is None
    assert result["customer_id"] is None
    assert result["status"] == "new"


def test_create_lead_missing_customer(crm_database):
    client, _ = crm_database

    response = client.post(
        PREFIX + "/leads",
        headers=HEADERS,
        json={
            "title": "Invalid customer reference",
            "customer_id": str(uuid4()),
        },
    )

    assert response.status_code == 404

    leads = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
    )

    assert leads.json()["total"] == 4


@pytest.mark.parametrize("role", [
    "super_admin",
    "admin",
    "support_manager",
])
def test_create_lead_allowed_roles(
    crm_database,
    monkeypatch,
    role,
):
    client, ids = crm_database

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    response = client.post(
        PREFIX + "/leads",
        headers=HEADERS,
        json={"title": "Authorized lead"},
    )

    assert response.status_code == 201


@pytest.mark.parametrize("role", [
    "content_editor",
    "hr_manager",
    "employee",
    "customer",
    "unknown",
    "",
])
def test_create_lead_restricted_roles(
    crm_database,
    monkeypatch,
    role,
):
    client, ids = crm_database

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    response = client.post(
        PREFIX + "/leads",
        headers=HEADERS,
        json={"title": "Unauthorized lead"},
    )

    assert response.status_code == 403


def test_create_lead_without_token(crm_database):
    client, _ = crm_database

    response = client.post(
        PREFIX + "/leads",
        json={"title": "Unauthorized lead"},
    )

    assert response.status_code == 401


@pytest.mark.parametrize("payload", [
    {},
    {"title": "   "},
    {"title": "Test", "priority": "invalid"},
    {"title": "Test", "status": "won"},
    {"title": "Test", "assigned_to": str(uuid4())},
    {"title": "Test", "submission_id": str(uuid4())},
    {"title": "Test", "actor_id": str(uuid4())},
    {
        "title": "Test",
        "next_follow_up_at": "2026-12-01T10:00:00",
    },
])
def test_create_lead_invalid_payload(crm_database, payload):
    client, _ = crm_database

    response = client.post(
        PREFIX + "/leads",
        headers=HEADERS,
        json=payload,
    )

    assert response.status_code == 422


def test_create_lead_follow_up(crm_database):
    client, _ = crm_database

    response = client.post(
        PREFIX + "/leads",
        headers=HEADERS,
        json={
            "title": "Scheduled follow-up",
            "next_follow_up_at": "2026-12-01T10:00:00+01:00",
        },
    )

    assert response.status_code == 201

    value = datetime.fromisoformat(
        response.json()["next_follow_up_at"].replace(
            "Z", "+00:00"
        )
    )

    assert value.hour == 9
    assert value.utcoffset() == timedelta(0)


def test_create_lead_atomic_rollback(
    crm_database,
    monkeypatch,
):
    client, _ = crm_database

    from app import crm

    original_add = Session.add

    def fail_activity(self, instance, *args, **kwargs):
        if isinstance(instance, LeadActivity):
            raise SQLAlchemyError(
                "Simulated activity storage failure"
            )

        return original_add(
            self,
            instance,
            *args,
            **kwargs,
        )

    with monkeypatch.context() as patch:
        patch.setattr(Session, "add", fail_activity)

        response = client.post(
            PREFIX + "/leads",
            headers=HEADERS,
            json={
                "title": "Rollback verification",
                "customer": {
                    "name": "Rollback Customer",
                    "email": "rollback@example.com",
                },
            },
        )

        assert response.status_code == 503
        assert "Simulated" not in response.text

    leads = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
    )

    customers = client.get(
        PREFIX + "/customers",
        headers=HEADERS,
    )

    assert leads.json()["total"] == 4
    assert customers.json()["total"] == 1


def test_update_lead_status(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={"status": "contacted"},
    )

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["status"] == "contacted"

    history = client.get(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
    ).json()

    assert history["total"] == 2

    activity = next(
        item for item in history["items"]
        if item["activity_type"] == "status_changed"
    )

    assert activity["actor_id"] == ids["identity"]


def test_update_lead_priority(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={"priority": "urgent"},
    )

    assert response.status_code == 200
    assert response.json()["priority"] == "urgent"


def test_update_lead_title(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={"title": "Updated enterprise opportunity"},
    )

    assert response.status_code == 200
    assert response.json()["title"] == (
        "Updated enterprise opportunity"
    )


def test_update_multiple_lead_fields(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={
            "status": "contacted",
            "priority": "urgent",
            "title": "Updated lead",
        },
    )

    assert response.status_code == 200

    result = response.json()

    assert result["status"] == "contacted"
    assert result["priority"] == "urgent"
    assert result["title"] == "Updated lead"

    history = client.get(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
    ).json()

    assert history["total"] == 4


def test_complete_lead_pipeline(crm_database):
    client, ids = crm_database

    for status in (
        "contacted",
        "qualified",
        "proposal_sent",
        "negotiation",
        "won",
    ):
        response = client.patch(
            PREFIX + "/leads/" + ids["new"],
            headers=HEADERS,
            json={"status": status},
        )

        assert response.status_code == 200
        assert response.json()["status"] == status


def test_invalid_status_transition(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={"status": "won"},
    )

    assert response.status_code == 409

    lead = client.get(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
    ).json()

    assert lead["status"] == "new"


def test_close_lead_as_lost(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={"status": "lost"},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "lost"


@pytest.mark.parametrize("role", [
    "super_admin",
    "admin",
])
def test_administrator_reopen_lead(
    crm_database,
    monkeypatch,
    role,
):
    client, ids = crm_database

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    response = client.patch(
        PREFIX + "/leads/" + ids["won"],
        headers=HEADERS,
        json={"status": "new"},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "new"


def test_support_manager_cannot_reopen(
    crm_database,
    monkeypatch,
):
    client, ids = crm_database

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            "support_manager",
            ids["identity"],
        ),
    )

    response = client.patch(
        PREFIX + "/leads/" + ids["lost"],
        headers=HEADERS,
        json={"status": "new"},
    )

    assert response.status_code == 403


def test_invalid_closed_lead_transition(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["won"],
        headers=HEADERS,
        json={"status": "qualified"},
    )

    assert response.status_code == 409


def test_update_follow_up(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={
            "next_follow_up_at":
                "2026-12-01T10:00:00+01:00",
        },
    )

    assert response.status_code == 200

    value = datetime.fromisoformat(
        response.json()["next_follow_up_at"].replace(
            "Z", "+00:00"
        )
    )

    assert value.hour == 9
    assert value.utcoffset() == timedelta(0)


def test_remove_follow_up(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={"next_follow_up_at": None},
    )

    assert response.status_code == 200
    assert response.json()["next_follow_up_at"] is None


def test_noop_update_preserves_history(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={
            "status": "new",
            "priority": "high",
        },
    )

    assert response.status_code == 200

    history = client.get(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
    ).json()

    assert history["total"] == 1


def test_update_missing_lead(crm_database):
    client, _ = crm_database

    response = client.patch(
        PREFIX + "/leads/" + str(uuid4()),
        headers=HEADERS,
        json={"priority": "urgent"},
    )

    assert response.status_code == 404


def test_update_without_token(crm_database):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        json={"priority": "urgent"},
    )

    assert response.status_code == 401


@pytest.mark.parametrize("role", [
    "content_editor",
    "hr_manager",
    "employee",
    "customer",
    "unknown",
    "",
])
def test_update_restricted_roles(
    crm_database,
    monkeypatch,
    role,
):
    client, ids = crm_database

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json={"priority": "urgent"},
    )

    assert response.status_code == 403


@pytest.mark.parametrize("payload", [
    {},
    {"status": "invalid"},
    {"priority": "invalid"},
    {"status": None},
    {"priority": None},
    {"title": "   "},
    {"assigned_to": str(uuid4())},
    {"customer_id": str(uuid4())},
    {"actor_id": str(uuid4())},
    {"next_follow_up_at": "2026-12-01T10:00:00"},
])
def test_update_invalid_payload(crm_database, payload):
    client, ids = crm_database

    response = client.patch(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
        json=payload,
    )

    assert response.status_code == 422


def test_update_atomic_rollback(
    crm_database,
    monkeypatch,
):
    client, ids = crm_database

    original_add = Session.add

    def fail_activity(self, instance, *args, **kwargs):
        if isinstance(instance, LeadActivity):
            raise SQLAlchemyError(
                "Simulated activity failure"
            )

        return original_add(
            self,
            instance,
            *args,
            **kwargs,
        )

    with monkeypatch.context() as patch:
        patch.setattr(Session, "add", fail_activity)

        response = client.patch(
            PREFIX + "/leads/" + ids["new"],
            headers=HEADERS,
            json={
                "status": "contacted",
                "priority": "urgent",
            },
        )

        assert response.status_code == 503
        assert "Simulated" not in response.text

    result = client.get(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
    ).json()

    assert result["status"] == "new"
    assert result["priority"] == "high"

    history = client.get(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
    ).json()

    assert history["total"] == 1


@pytest.fixture
def staff_directory(crm_database, monkeypatch):
    from app.crm_schemas import StaffResponse

    client, ids = crm_database

    staff = [
        StaffResponse(
            id=ids["identity"],
            email="admin@example.com",
            role="super_admin",
        ),
        StaffResponse(
            id=uuid4(),
            email="support@example.com",
            role="support_manager",
        ),
    ]

    def list_staff(session, page, page_size):
        start = (page - 1) * page_size

        return staff[start:start + page_size], len(staff)

    def get_staff(session, user_id):
        return next(
            (
                member for member in staff
                if member.id == user_id
            ),
            None,
        )

    monkeypatch.setattr(
        "app.crm.list_eligible_staff",
        list_staff,
    )

    monkeypatch.setattr(
        "app.crm.eligible_staff_member",
        get_staff,
    )

    return client, ids, staff


def test_staff_directory(staff_directory):
    client, _, staff = staff_directory

    response = client.get(
        PREFIX + "/staff",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"

    result = response.json()

    assert result["total"] == 2

    assert {
        item["id"] for item in result["items"]
    } == {
        str(member.id) for member in staff
    }

    for item in result["items"]:
        assert set(item) == {"id", "email", "role"}


def test_staff_directory_pagination(staff_directory):
    client, _, _ = staff_directory

    first = client.get(
        PREFIX + "/staff",
        headers=HEADERS,
        params={"page": 1, "page_size": 1},
    )

    assert first.status_code == 200
    assert first.json()["total"] == 2
    assert first.json()["has_next_page"] is True

    second = client.get(
        PREFIX + "/staff",
        headers=HEADERS,
        params={"page": 2, "page_size": 1},
    )

    assert second.status_code == 200
    assert second.json()["has_next_page"] is False

    assert (
        first.json()["items"][0]["id"]
        != second.json()["items"][0]["id"]
    )


@pytest.mark.parametrize("role", [
    "super_admin",
    "admin",
])
def test_staff_assignment_allowed_roles(
    staff_directory,
    monkeypatch,
    role,
):
    client, ids, staff = staff_directory

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    directory = client.get(
        PREFIX + "/staff",
        headers=HEADERS,
    )

    assert directory.status_code == 200

    response = client.patch(
        PREFIX + "/leads/" + ids["new"] + "/assignment",
        headers=HEADERS,
        json={"assigned_to": str(staff[1].id)},
    )

    assert response.status_code == 200
    assert response.json()["assigned_to"] == str(staff[1].id)


@pytest.mark.parametrize("role", [
    "support_manager",
    "content_editor",
    "hr_manager",
    "employee",
    "customer",
    "unknown",
    "",
])
def test_staff_assignment_restricted_roles(
    staff_directory,
    monkeypatch,
    role,
):
    client, ids, staff = staff_directory

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    directory = client.get(
        PREFIX + "/staff",
        headers=HEADERS,
    )

    assert directory.status_code == 403

    response = client.patch(
        PREFIX + "/leads/" + ids["new"] + "/assignment",
        headers=HEADERS,
        json={"assigned_to": str(staff[0].id)},
    )

    assert response.status_code == 403


def test_staff_directory_without_token(staff_directory):
    client, _, _ = staff_directory

    response = client.get(PREFIX + "/staff")

    assert response.status_code == 401


def test_assignment_without_token(staff_directory):
    client, ids, staff = staff_directory

    response = client.patch(
        PREFIX + "/leads/" + ids["new"] + "/assignment",
        json={"assigned_to": str(staff[0].id)},
    )

    assert response.status_code == 401


def test_assign_lead(staff_directory):
    client, ids, staff = staff_directory

    response = client.patch(
        PREFIX + "/leads/" + ids["new"] + "/assignment",
        headers=HEADERS,
        json={"assigned_to": str(staff[0].id)},
    )

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["assigned_to"] == str(staff[0].id)

    history = client.get(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
    ).json()

    assert history["total"] == 2

    activity = next(
        item for item in history["items"]
        if item["activity_type"] == "assignment_changed"
    )

    assert activity["actor_id"] == ids["identity"]


def test_reassign_lead(staff_directory):
    client, ids, staff = staff_directory

    response = client.patch(
        PREFIX + "/leads/" + ids["qualified"] + "/assignment",
        headers=HEADERS,
        json={"assigned_to": str(staff[1].id)},
    )

    assert response.status_code == 200
    assert response.json()["assigned_to"] == str(staff[1].id)


def test_unassign_lead(staff_directory):
    client, ids, _ = staff_directory

    response = client.patch(
        PREFIX + "/leads/" + ids["qualified"] + "/assignment",
        headers=HEADERS,
        json={"assigned_to": None},
    )

    assert response.status_code == 200
    assert response.json()["assigned_to"] is None


def test_assignment_noop(staff_directory):
    client, ids, staff = staff_directory

    before = client.get(
        PREFIX + "/leads/" + ids["qualified"],
        headers=HEADERS,
    ).json()

    response = client.patch(
        PREFIX + "/leads/" + ids["qualified"] + "/assignment",
        headers=HEADERS,
        json={"assigned_to": str(staff[0].id)},
    )

    assert response.status_code == 200
    assert response.json()["updated_at"] == before["updated_at"]

    history = client.get(
        PREFIX + "/leads/" + ids["qualified"] + "/activities",
        headers=HEADERS,
    ).json()

    assert history["total"] == 0


def test_ineligible_staff_assignment(staff_directory):
    client, ids, _ = staff_directory

    response = client.patch(
        PREFIX + "/leads/" + ids["new"] + "/assignment",
        headers=HEADERS,
        json={"assigned_to": str(uuid4())},
    )

    assert response.status_code == 422

    lead = client.get(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
    ).json()

    assert lead["assigned_to"] is None


def test_assignment_missing_lead(staff_directory):
    client, _, staff = staff_directory

    response = client.patch(
        PREFIX + "/leads/" + str(uuid4()) + "/assignment",
        headers=HEADERS,
        json={"assigned_to": str(staff[0].id)},
    )

    assert response.status_code == 404


@pytest.mark.parametrize("payload", [
    {},
    {"assigned_to": "invalid-uuid"},
    {"assigned_to": None, "actor_id": str(uuid4())},
    {"assigned_to": None, "status": "won"},
])
def test_invalid_assignment_payload(staff_directory, payload):
    client, ids, _ = staff_directory

    response = client.patch(
        PREFIX + "/leads/" + ids["new"] + "/assignment",
        headers=HEADERS,
        json=payload,
    )

    assert response.status_code == 422


def test_staff_directory_failure(
    staff_directory,
    monkeypatch,
):
    client, _, _ = staff_directory

    def fail(*args, **kwargs):
        raise SQLAlchemyError("Private directory error")

    monkeypatch.setattr(
        "app.crm.list_eligible_staff",
        fail,
    )

    response = client.get(
        PREFIX + "/staff",
        headers=HEADERS,
    )

    assert response.status_code == 503
    assert "Private directory error" not in response.text


def test_assignment_atomic_rollback(
    staff_directory,
    monkeypatch,
):
    client, ids, staff = staff_directory

    original_add = Session.add

    def fail_activity(self, instance, *args, **kwargs):
        if isinstance(instance, LeadActivity):
            raise SQLAlchemyError(
                "Simulated assignment activity failure"
            )

        return original_add(
            self,
            instance,
            *args,
            **kwargs,
        )

    with monkeypatch.context() as patch:
        patch.setattr(Session, "add", fail_activity)

        response = client.patch(
            PREFIX + "/leads/" + ids["new"] + "/assignment",
            headers=HEADERS,
            json={"assigned_to": str(staff[0].id)},
        )

        assert response.status_code == 503
        assert "Simulated" not in response.text

    lead = client.get(
        PREFIX + "/leads/" + ids["new"],
        headers=HEADERS,
    ).json()

    assert lead["assigned_to"] is None

    history = client.get(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
    ).json()

    assert history["total"] == 1


@pytest.mark.parametrize("activity_type", [
    "note",
    "call",
    "email",
    "meeting",
    "follow_up",
])
def test_create_staff_activity(
    crm_database,
    activity_type,
):
    client, ids = crm_database

    url = (
        PREFIX
        + "/leads/"
        + ids["new"]
        + "/activities"
    )

    response = client.post(
        url,
        headers=HEADERS,
        json={
            "activity_type": activity_type,
            "description": "Customer interaction recorded.",
        },
    )

    assert response.status_code == 201
    assert response.headers["cache-control"] == "no-store"

    result = response.json()

    assert result["activity_type"] == activity_type
    assert result["actor_id"] == ids["identity"]
    assert result["lead_id"] == ids["new"]

    history = client.get(
        url,
        headers=HEADERS,
    )

    assert history.status_code == 200
    assert history.json()["total"] == 2

    assert result["id"] in {
        item["id"]
        for item in history.json()["items"]
    }


@pytest.mark.parametrize("role", [
    "super_admin",
    "admin",
    "support_manager",
])
def test_activity_allowed_roles(
    crm_database,
    monkeypatch,
    role,
):
    client, ids = crm_database

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    response = client.post(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
        json={
            "activity_type": "note",
            "description": "Authorized staff note.",
        },
    )

    assert response.status_code == 201


@pytest.mark.parametrize("role", [
    "content_editor",
    "hr_manager",
    "employee",
    "customer",
    "unknown",
    "",
])
def test_activity_restricted_roles(
    crm_database,
    monkeypatch,
    role,
):
    client, ids = crm_database

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda *args, **kwargs: AuthResponse(
            role,
            ids["identity"],
        ),
    )

    response = client.post(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
        json={
            "activity_type": "note",
            "description": "Unauthorized note.",
        },
    )

    assert response.status_code == 403


def test_activity_without_token(crm_database):
    client, ids = crm_database

    response = client.post(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        json={
            "activity_type": "note",
            "description": "Unauthorized activity.",
        },
    )

    assert response.status_code == 401


def test_activity_missing_lead(crm_database):
    client, _ = crm_database

    response = client.post(
        PREFIX + "/leads/" + str(uuid4()) + "/activities",
        headers=HEADERS,
        json={
            "activity_type": "note",
            "description": "Missing lead verification.",
        },
    )

    assert response.status_code == 404


@pytest.mark.parametrize("payload", [
    {},
    {
        "activity_type": "note",
        "description": "   ",
    },
    {
        "activity_type": "note",
        "description": "x" * 5001,
    },
    {
        "activity_type": "invalid",
        "description": "Invalid activity.",
    },
    {
        "activity_type": "created",
        "description": "Fake system activity.",
    },
    {
        "activity_type": "status_changed",
        "description": "Fake status update.",
    },
    {
        "activity_type": "assignment_changed",
        "description": "Fake assignment.",
    },
    {
        "activity_type": "note",
        "description": "Fake actor.",
        "actor_id": str(uuid4()),
    },
    {
        "activity_type": "note",
        "description": "Fake lead reference.",
        "lead_id": str(uuid4()),
    },
    {
        "activity_type": "note",
        "description": "Fake timestamp.",
        "created_at": "2026-01-01T10:00:00Z",
    },
])
def test_activity_invalid_payload(
    crm_database,
    payload,
):
    client, ids = crm_database

    response = client.post(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
        json=payload,
    )

    assert response.status_code == 422


def test_created_activity_isolation(crm_database):
    client, ids = crm_database

    response = client.post(
        PREFIX + "/leads/" + ids["new"] + "/activities",
        headers=HEADERS,
        json={
            "activity_type": "note",
            "description": "Lead-specific interaction.",
        },
    )

    assert response.status_code == 201

    history = client.get(
        PREFIX
        + "/leads/"
        + ids["qualified"]
        + "/activities",
        headers=HEADERS,
    )

    assert history.status_code == 200
    assert history.json()["total"] == 0


def test_activity_updates_lead_timestamp(crm_database):
    client, ids = crm_database

    lead_url = PREFIX + "/leads/" + ids["new"]

    before = client.get(
        lead_url,
        headers=HEADERS,
    ).json()

    response = client.post(
        lead_url + "/activities",
        headers=HEADERS,
        json={
            "activity_type": "meeting",
            "description": "Customer discovery meeting.",
        },
    )

    assert response.status_code == 201

    after = client.get(
        lead_url,
        headers=HEADERS,
    ).json()

    def parse_timestamp(value):
        result = datetime.fromisoformat(
            value.replace("Z", "+00:00")
        )

        if result.tzinfo is None:
            result = result.replace(tzinfo=timezone.utc)

        return result

    assert parse_timestamp(after["updated_at"]) > (
        parse_timestamp(before["updated_at"])
    )

    assert after["status"] == before["status"]
    assert after["priority"] == before["priority"]
    assert after["assigned_to"] == before["assigned_to"]


def test_activity_atomic_rollback(
    crm_database,
    monkeypatch,
):
    client, ids = crm_database

    lead_url = PREFIX + "/leads/" + ids["new"]

    before = client.get(
        lead_url,
        headers=HEADERS,
    ).json()

    original_flush = Session.flush

    def fail_activity_flush(self, *args, **kwargs):
        if any(
            isinstance(item, LeadActivity)
            for item in self.new
        ):
            raise SQLAlchemyError(
                "Simulated activity persistence failure"
            )

        return original_flush(
            self,
            *args,
            **kwargs,
        )

    with monkeypatch.context() as patch:
        patch.setattr(
            Session,
            "flush",
            fail_activity_flush,
        )

        response = client.post(
            lead_url + "/activities",
            headers=HEADERS,
            json={
                "activity_type": "note",
                "description": "Rollback verification.",
            },
        )

        assert response.status_code == 503
        assert "Simulated" not in response.text

    after = client.get(
        lead_url,
        headers=HEADERS,
    ).json()

    assert after["updated_at"] == before["updated_at"]

    history = client.get(
        lead_url + "/activities",
        headers=HEADERS,
    ).json()

    assert history["total"] == 1


@pytest.mark.parametrize(
    "path",
    ["/summary", "/leads", "/customers", "/staff"],
)
def test_crm_read_endpoints_require_authentication(
    crm_database,
    path,
):
    client, _ = crm_database

    response = client.get(PREFIX + path)

    assert response.status_code == 401


def test_crm_assigned_only_filter(crm_database):
    client, ids = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"unassigned": "false"},
    )

    assert response.status_code == 200

    items = response.json()["items"]

    assert items
    assert all(
        item["assigned_to"] is not None
        for item in items
    )

    assert ids["qualified"] in {
        item["id"] for item in items
    }


def test_crm_assignment_filter_invalid_boolean(
    crm_database,
):
    client, _ = crm_database

    response = client.get(
        PREFIX + "/leads",
        headers=HEADERS,
        params={"unassigned": "invalid"},
    )

    assert response.status_code == 422


def test_crm_activity_rejects_spoofed_actor(
    crm_database,
):
    client, ids = crm_database

    response = client.post(
        PREFIX + f"/leads/{ids['new']}/activities",
        headers=HEADERS,
        json={
            "activity_type": "note",
            "description": "Authorization boundary test",
            "actor_id": str(uuid4()),
        },
    )

    assert response.status_code == 422
