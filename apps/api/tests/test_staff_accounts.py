from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.pool import StaticPool

from app import admin, inquiries, staff_accounts
from app.audit_models import AuditEvent
from app.main import app

VIEWER_IDS = {"super": str(uuid4()), "admin": str(uuid4()), "editor": str(uuid4())}
VIEWER_ROLES = {"super": "super_admin", "admin": "admin", "editor": "content_editor"}


class FakeSupabase:
    """In-memory stand-in for the Supabase Auth admin API."""

    def __init__(self):
        self.users: dict[str, dict] = {}
        self.calls: list[tuple[str, str]] = []

    def add(self, email, role, signed_in=True):
        identity = str(uuid4())
        self.users[identity] = {
            "id": identity, "email": email, "app_metadata": {"sholit_role": role},
            "last_sign_in_at": "2026-11-01T10:00:00Z" if signed_in else None,
            "created_at": "2026-10-01T10:00:00Z",
        }
        return identity

    def request(self, method, url, headers=None, params=None, json=None, timeout=None):
        path = url.removeprefix("https://auth.example.com")
        self.calls.append((method, path))
        assert headers["Authorization"] == "Bearer service-key"
        request = httpx.Request(method, url)
        if method == "GET" and path == "/auth/v1/admin/users":
            return httpx.Response(200, json={"users": list(self.users.values())}, request=request)
        if method == "POST" and path == "/auth/v1/invite":
            assert params["redirect_to"] == "https://sholit.com/admin/reset-password"
            if any(u["email"] == json["email"] for u in self.users.values()):
                return httpx.Response(422, json={"msg": "exists"}, request=request)
            identity = str(uuid4())
            self.users[identity] = {"id": identity, "email": json["email"], "app_metadata": {},
                                    "last_sign_in_at": None, "created_at": "2026-11-28T10:00:00Z"}
            return httpx.Response(200, json=self.users[identity], request=request)
        identity = path.rsplit("/", 1)[-1]
        if identity not in self.users:
            return httpx.Response(404, json={}, request=request)
        if method == "GET":
            return httpx.Response(200, json=self.users[identity], request=request)
        if method == "PUT":
            self.users[identity]["app_metadata"] = {**self.users[identity]["app_metadata"], **json["app_metadata"]}
            return httpx.Response(200, json=self.users[identity], request=request)
        raise AssertionError(f"unexpected call {method} {path}")


@pytest.fixture
def fake(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    inquiries.Base.metadata.create_all(engine)
    monkeypatch.setattr(inquiries, "engine", engine)
    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.com")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service-key")
    monkeypatch.setenv("SHOLIT_SITE_URL", "https://sholit.com")

    def get_user(url, headers, timeout):
        token = headers["Authorization"].removeprefix("Bearer ")
        return httpx.Response(200, json={"id": VIEWER_IDS[token], "app_metadata": {"sholit_role": VIEWER_ROLES[token]}},
                              request=httpx.Request("GET", url))

    monkeypatch.setattr(admin.httpx, "get", get_user)
    supabase = FakeSupabase()
    monkeypatch.setattr(staff_accounts.httpx, "request", supabase.request)
    supabase.engine = engine
    return supabase


def call(method, path, token, **kwargs):
    with TestClient(app) as client:
        return client.request(method, path, headers={"Authorization": f"Bearer {token}"}, **kwargs)


def test_super_admin_invites_super_admin_and_it_is_audited(fake):
    response = call("POST", "/api/v1/admin/staff", "super", json={"email": " New.Admin@Example.com ", "role": "super_admin"})
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["email"] == "new.admin@example.com"
    assert body["role"] == "super_admin"
    assert body["status"] == "invited"
    with inquiries.Session(fake.engine) as session:
        event = session.scalars(select(AuditEvent)).one()
    assert (event.category, event.action, event.entity_type, event.actor_role) == ("administration", "created", "account", "super_admin")


def test_admin_can_invite_staff_but_not_administrators(fake):
    assert call("POST", "/api/v1/admin/staff", "admin", json={"email": "editor@example.com", "role": "content_editor"}).status_code == 201
    for role in ("admin", "super_admin"):
        assert call("POST", "/api/v1/admin/staff", "admin", json={"email": f"{role}@example.com", "role": role}).status_code == 403


def test_non_admin_roles_cannot_manage_staff(fake):
    assert call("GET", "/api/v1/admin/staff", "editor").status_code == 403
    assert call("POST", "/api/v1/admin/staff", "editor", json={"email": "x@example.com", "role": "employee"}).status_code == 403


def test_listing_shows_only_staff_and_roles_viewer_may_assign(fake):
    fake.add("owner@example.com", "super_admin")
    fake.add("pending@example.com", "hr_manager", signed_in=False)
    fake.users[str(uuid4())] = {"id": str(uuid4()), "email": "customer@example.com", "app_metadata": {}}
    response = call("GET", "/api/v1/admin/staff", "admin")
    assert response.status_code == 200
    body = response.json()
    assert [item["email"] for item in body["items"]] == ["owner@example.com", "pending@example.com"]
    assert body["items"][1]["status"] == "invited"
    assert "admin" not in body["assignable_roles"] and "employee" in body["assignable_roles"]
    assert response.headers["cache-control"] == "no-store"


def test_duplicate_invite_and_invalid_email_are_rejected(fake):
    fake.add("taken@example.com", "employee")
    assert call("POST", "/api/v1/admin/staff", "super", json={"email": "taken@example.com", "role": "admin"}).status_code == 409
    assert call("POST", "/api/v1/admin/staff", "super", json={"email": "not-an-email", "role": "admin"}).status_code == 422


def test_role_changes_respect_hierarchy_and_self_protection(fake):
    staff = fake.add("staff@example.com", "employee")
    boss = fake.add("boss@example.com", "admin")
    fake.users[VIEWER_IDS["super"]] = {"id": VIEWER_IDS["super"], "email": "me@example.com", "app_metadata": {"sholit_role": "super_admin"}}

    assert call("PATCH", f"/api/v1/admin/staff/{staff}", "admin", json={"role": "hr_manager"}).json()["role"] == "hr_manager"
    assert call("PATCH", f"/api/v1/admin/staff/{staff}", "admin", json={"role": "admin"}).status_code == 403
    assert call("PATCH", f"/api/v1/admin/staff/{boss}", "admin", json={"role": "employee"}).status_code == 403
    assert call("PATCH", f"/api/v1/admin/staff/{staff}", "super", json={"role": "admin"}).json()["role"] == "admin"
    assert call("PATCH", f"/api/v1/admin/staff/{VIEWER_IDS['super']}", "super", json={"role": "employee"}).status_code == 403
    assert call("PATCH", f"/api/v1/admin/staff/{uuid4()}", "super", json={"role": "employee"}).status_code == 404


def test_removing_access_clears_the_role(fake):
    staff = fake.add("leaver@example.com", "support_manager")
    response = call("PATCH", f"/api/v1/admin/staff/{staff}", "super", json={"role": None})
    assert response.status_code == 200 and response.json() is None
    assert fake.users[staff]["app_metadata"]["sholit_role"] is None


def test_missing_service_key_reports_unconfigured(fake, monkeypatch):
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY")
    response = call("GET", "/api/v1/admin/staff", "super")
    assert response.status_code == 503
    assert "not configured" in response.json()["detail"]


def test_bootstrap_command_invites_or_promotes(fake, capsys):
    assert staff_accounts.main(["first@example.com", "super_admin"]) == 0
    assert "Invitation sent" in capsys.readouterr().out
    existing = fake.add("existing@example.com", "employee")
    assert staff_accounts.main(["existing@example.com", "super_admin"]) == 0
    assert fake.users[existing]["app_metadata"]["sholit_role"] == "super_admin"
