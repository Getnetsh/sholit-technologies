from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import inquiries, local_auth
from app.audit_models import AuditEvent
from app.main import app

PASSWORD = "correct horse battery"


@pytest.fixture
def engine(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    inquiries.Base.metadata.create_all(engine)
    monkeypatch.setattr(inquiries, "engine", engine)
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    return engine


def add_account(engine, email, role, password=PASSWORD, must_change=False, active=True):
    with Session(engine) as session:
        account = local_auth.StaffLogin(email=email, role=role, password_hash=local_auth.hash_password(password),
                                        must_change_password=must_change, active=active, created_at=datetime.now(timezone.utc))
        session.add(account)
        session.commit()
        return str(account.id)


def call(method, path, token=None, **kwargs):
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    with TestClient(app) as client:
        return client.request(method, path, headers=headers, **kwargs)


def login(email, password=PASSWORD):
    return call("POST", "/api/v1/auth/login", json={"email": email, "password": password})


def test_password_hash_round_trip():
    stored = local_auth.hash_password(PASSWORD)
    assert stored.startswith("scrypt$") and PASSWORD not in stored
    assert local_auth.check_password(PASSWORD, stored)
    assert not local_auth.check_password("wrong password!!", stored)
    assert not local_auth.check_password(PASSWORD, "garbage")


def test_sign_in_works_without_supabase_and_unlocks_admin_routes(engine):
    add_account(engine, "boss@sholit.com", "super_admin")
    response = login("  Boss@Sholit.com ")
    assert response.status_code == 200
    token = response.json()["access_token"]
    assert token.startswith("sl_") and response.json()["role"] == "super_admin"

    me = call("GET", "/api/v1/auth/me", token)
    assert me.json()["email"] == "boss@sholit.com" and me.json()["sign_in_method"] == "password"
    # Existing role-protected routes accept the built-in token.
    assert call("PUT", "/api/v1/admin/site-blocks/home.hero.title", token, json={"text_en": "Hi"}).status_code == 200

    with Session(engine) as session:
        stored = session.scalars(select(local_auth.StaffLoginSession.token_hash)).all()
        assert token not in stored and local_auth.token_digest(token) in stored
        assert session.scalar(select(AuditEvent).where(AuditEvent.action == "login", AuditEvent.outcome == "success"))

    assert call("POST", "/api/v1/auth/logout", token).status_code == 204
    assert call("GET", "/api/v1/auth/me", token).status_code == 401


def test_wrong_password_unknown_email_and_inactive_get_the_same_answer(engine):
    add_account(engine, "staff@sholit.com", "employee")
    add_account(engine, "gone@sholit.com", "employee", active=False)
    for email, password in [("staff@sholit.com", "wrong password!!"), ("nobody@sholit.com", PASSWORD), ("gone@sholit.com", PASSWORD), ("not-an-email", PASSWORD)]:
        response = login(email, password)
        assert response.status_code == 401
        assert response.json()["detail"] == "Sign-in failed. Check your work email and current password. For security, we can't identify which credential was incorrect. Use your account's password recovery option if needed."


def test_repeated_failures_lock_the_account(engine, monkeypatch):
    monkeypatch.setattr("app.request_limits.RequestLimits.allow", lambda *args: True)
    add_account(engine, "staff@sholit.com", "employee")
    for _ in range(local_auth.MAX_FAILURES):
        assert login("staff@sholit.com", "wrong password!!").status_code == 401
    assert login("staff@sholit.com").status_code == 429


def test_change_password_requires_current_and_signs_out_other_sessions(engine):
    add_account(engine, "staff@sholit.com", "employee", must_change=True)
    first = login("staff@sholit.com").json()
    assert first["must_change_password"] is True
    other = login("staff@sholit.com").json()["access_token"]
    token = first["access_token"]
    assert call("POST", "/api/v1/auth/password", token, json={"current_password": "nope", "new_password": "a brand new passphrase"}).status_code == 403
    assert call("POST", "/api/v1/auth/password", token, json={"current_password": PASSWORD, "new_password": "short"}).status_code == 422
    assert call("POST", "/api/v1/auth/password", token, json={"current_password": PASSWORD, "new_password": "a brand new passphrase"}).status_code == 204
    assert call("GET", "/api/v1/auth/me", token).json()["must_change_password"] is False
    assert call("GET", "/api/v1/auth/me", other).status_code == 401
    assert login("staff@sholit.com", "a brand new passphrase").status_code == 200


def test_admins_manage_password_accounts_within_their_level(engine):
    add_account(engine, "super@sholit.com", "super_admin")
    admin_id = add_account(engine, "admin@sholit.com", "admin")
    super_token = login("super@sholit.com").json()["access_token"]
    admin_token = login("admin@sholit.com").json()["access_token"]

    new = {"email": "writer@sholit.com", "name": "Writer", "role": "content_editor", "password": "temporary passphrase"}
    created = call("POST", "/api/v1/admin/staff-logins", admin_token, json=new)
    assert created.status_code == 201 and created.json()["must_change_password"] is True
    assert call("POST", "/api/v1/admin/staff-logins", admin_token, json=new).status_code == 409
    assert call("POST", "/api/v1/admin/staff-logins", admin_token, json={**new, "email": "a2@sholit.com", "role": "admin"}).status_code == 403
    assert call("POST", "/api/v1/admin/staff-logins", super_token, json={**new, "email": "a2@sholit.com", "role": "admin"}).status_code == 201

    writer_id = created.json()["id"]
    writer_token = login("writer@sholit.com", "temporary passphrase").json()["access_token"]
    assert call("GET", "/api/v1/admin/staff-logins", writer_token).status_code == 403

    # Admins cannot touch administrator accounts or change themselves.
    super_id = call("GET", "/api/v1/auth/me", super_token).json()["id"]
    assert call("PATCH", f"/api/v1/admin/staff-logins/{super_id}", admin_token, json={"active": False}).status_code == 403
    assert call("PATCH", f"/api/v1/admin/staff-logins/{admin_id}", admin_token, json={"role": "employee"}).status_code == 403

    # Deactivating signs the person out; a password reset requires a change at next sign-in.
    assert call("PATCH", f"/api/v1/admin/staff-logins/{writer_id}", admin_token, json={"active": False}).status_code == 200
    assert call("GET", "/api/v1/auth/me", writer_token).status_code == 401
    reset = call("PATCH", f"/api/v1/admin/staff-logins/{writer_id}", super_token, json={"active": True, "password": "another temp phrase"})
    assert reset.status_code == 200 and reset.json()["must_change_password"] is True
    assert login("writer@sholit.com", "another temp phrase").status_code == 200
    listing = call("GET", "/api/v1/admin/staff-logins", super_token).json()
    assert listing["viewer_role"] == "super_admin" and len(listing["items"]) == 4


def test_command_line_creates_the_first_super_admin(engine, monkeypatch, capsys):
    monkeypatch.setattr(inquiries, "initialize_local_database", lambda: None)
    answers = iter([PASSWORD, PASSWORD])
    monkeypatch.setattr(local_auth.getpass, "getpass", lambda prompt: next(answers))
    assert local_auth.main(["create", "Owner@Sholit.com", "super_admin"]) == 0
    assert "Created super_admin" in capsys.readouterr().out
    assert login("owner@sholit.com").json()["role"] == "super_admin"
    answers = iter([PASSWORD, "different password"])
    assert local_auth.main(["reset-password", "owner@sholit.com"]) == 1


def test_server_generates_a_temporary_password_when_none_is_given(engine):
    add_account(engine, "super@sholit.com", "super_admin")
    token = login("super@sholit.com").json()["access_token"]

    created = call("POST", "/api/v1/admin/staff-logins", token, json={"email": "new@sholit.com", "role": "employee"})
    assert created.status_code == 201
    temporary = created.json()["temporary_password"]
    assert len(temporary) == 19 and temporary.count("-") == 3
    assert created.json()["must_change_password"] is True
    # An administrator-chosen password is never echoed back.
    chosen = call("POST", "/api/v1/admin/staff-logins", token,
                  json={"email": "own@sholit.com", "role": "employee", "password": "temporary passphrase"})
    assert chosen.status_code == 201 and chosen.json()["temporary_password"] is None
    assert "temporary_password" not in call("GET", "/api/v1/admin/staff-logins", token).json()["items"][0]

    signed_in = login("new@sholit.com", temporary).json()
    assert signed_in["must_change_password"] is True

    reset = call("PATCH", f"/api/v1/admin/staff-logins/{created.json()['id']}", token, json={"generate_password": True})
    assert reset.status_code == 200 and reset.json()["temporary_password"] not in (None, temporary)
    assert login("new@sholit.com", temporary).status_code == 401
    assert login("new@sholit.com", reset.json()["temporary_password"]).status_code == 200

    me = call("GET", "/api/v1/auth/me", token).json()["id"]
    assert call("PATCH", f"/api/v1/admin/staff-logins/{me}", token, json={"generate_password": True}).status_code == 403


def test_temporary_password_only_allows_changing_it(engine):
    add_account(engine, "editor@sholit.com", "super_admin", must_change=True)
    token = login("editor@sholit.com").json()["access_token"]

    assert call("GET", "/api/v1/auth/me", token).status_code == 200
    blocked = call("PUT", "/api/v1/admin/site-blocks/home.hero.title", token, json={"text_en": "Hi"})
    assert blocked.status_code == 403 and "temporary password" in blocked.json()["detail"]
    assert call("GET", "/api/v1/admin/staff-logins", token).status_code == 403

    assert call("POST", "/api/v1/auth/password", token,
                json={"current_password": PASSWORD, "new_password": "my own new passphrase"}).status_code == 204
    assert call("PUT", "/api/v1/admin/site-blocks/home.hero.title", token, json={"text_en": "Hi"}).status_code == 200
