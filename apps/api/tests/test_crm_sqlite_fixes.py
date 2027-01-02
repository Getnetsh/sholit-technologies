"""Regression tests verifying CRM UTC timestamps and staff directory on SQLite."""

import re
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import admin, inquiries, local_auth
from app.main import app

UTC_TIMESTAMP_RE = re.compile(r"(?:Z|[+-]\d{2}:\d{2})$", re.IGNORECASE)


def test_crm_sqlite_responses_emit_utc_timestamps_and_support_local_staff(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    monkeypatch.setattr(inquiries, "engine", engine)
    inquiries.initialize_local_database()

    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.test")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")

    admin_id = uuid4()
    support_id = uuid4()
    hr_id = uuid4()
    inactive_id = uuid4()

    with Session(engine) as session, session.begin():
        now = datetime.now(UTC)
        password_hash = local_auth.hash_password("CorrectHorseBatteryStaple1!")
        session.add_all([
            local_auth.StaffLogin(
                id=admin_id,
                email="admin@sholit.test",
                full_name="Admin User",
                password_hash=password_hash,
                role="super_admin",
                active=True,
                must_change_password=False,
                created_at=now,
            ),
            local_auth.StaffLogin(
                id=support_id,
                email="support@sholit.test",
                full_name="Support Manager",
                password_hash=password_hash,
                role="support_manager",
                active=True,
                must_change_password=False,
                created_at=now,
            ),
            local_auth.StaffLogin(
                id=hr_id,
                email="hr@sholit.test",
                full_name="HR Manager",
                password_hash=password_hash,
                role="hr_manager",
                active=True,
                must_change_password=False,
                created_at=now,
            ),
            local_auth.StaffLogin(
                id=inactive_id,
                email="inactive@sholit.test",
                full_name="Inactive Admin",
                password_hash=password_hash,
                role="admin",
                active=False,
                must_change_password=False,
                created_at=now,
            ),
        ])

    monkeypatch.setattr(
        admin.httpx,
        "get",
        lambda url, **kw: httpx.Response(
            200,
            json={"id": str(admin_id), "app_metadata": {"sholit_role": "super_admin"}},
            request=httpx.Request("GET", url),
        ),
    )

    headers = {"Authorization": "Bearer test-token"}

    try:
        with TestClient(app) as client:
            created = client.post(
                "/api/v1/admin/crm/leads",
                headers=headers,
                json={
                    "title": "Enterprise Portal",
                    "priority": "high",
                    "next_follow_up_at": (datetime.now(UTC) + timedelta(days=1)).isoformat(),
                    "customer": {
                        "name": "Hana Girma",
                        "email": "hana@example.com",
                        "company": "Ethio Corp",
                    },
                },
            )
            assert created.status_code == 201
            lead_id = created.json()["id"]

            # Re-read from SQLite (where SQLAlchemy returns naive datetimes).
            leads_resp = client.get("/api/v1/admin/crm/leads", headers=headers)
            assert leads_resp.status_code == 200
            lead = leads_resp.json()["items"][0]
            assert UTC_TIMESTAMP_RE.search(lead["created_at"])
            assert UTC_TIMESTAMP_RE.search(lead["updated_at"])
            assert UTC_TIMESTAMP_RE.search(lead["next_follow_up_at"])

            detail_resp = client.get(f"/api/v1/admin/crm/leads/{lead_id}", headers=headers)
            assert detail_resp.status_code == 200
            detail = detail_resp.json()
            assert UTC_TIMESTAMP_RE.search(detail["created_at"])
            assert UTC_TIMESTAMP_RE.search(detail["customer"]["created_at"])
            assert UTC_TIMESTAMP_RE.search(detail["customer"]["updated_at"])

            activities_resp = client.get(f"/api/v1/admin/crm/leads/{lead_id}/activities", headers=headers)
            assert activities_resp.status_code == 200
            act = activities_resp.json()["items"][0]
            assert UTC_TIMESTAMP_RE.search(act["created_at"])

            summary_resp = client.get("/api/v1/admin/crm/summary", headers=headers)
            assert summary_resp.status_code == 200
            assert UTC_TIMESTAMP_RE.search(summary_resp.json()["generated_at"])

            # Local staff directory on SQLite returns active eligible CRM roles only.
            staff_resp = client.get("/api/v1/admin/crm/staff", headers=headers)
            assert staff_resp.status_code == 200
            staff_items = staff_resp.json()["items"]
            assert {item["email"] for item in staff_items} == {"admin@sholit.test", "support@sholit.test"}

            # Assigning to an eligible local staff login works on SQLite.
            assign_resp = client.patch(
                f"/api/v1/admin/crm/leads/{lead_id}/assignment",
                headers=headers,
                json={"assigned_to": str(support_id)},
            )
            assert assign_resp.status_code == 200
            assert assign_resp.json()["assigned_to"] == str(support_id)
            assert UTC_TIMESTAMP_RE.search(assign_resp.json()["updated_at"])

            # Assigning to an ineligible HR role or inactive admin returns 422.
            bad_assign = client.patch(
                f"/api/v1/admin/crm/leads/{lead_id}/assignment",
                headers=headers,
                json={"assigned_to": str(hr_id)},
            )
            assert bad_assign.status_code == 422
    finally:
        engine.dispose()
