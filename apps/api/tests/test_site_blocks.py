from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.pool import StaticPool

from app import admin, inquiries
from app.audit_models import AuditEvent
from app.main import app

ROLES = {"editor": "content_editor", "admin": "admin", "hr": "hr_manager"}


@pytest.fixture
def engine(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    inquiries.Base.metadata.create_all(engine)
    monkeypatch.setattr(inquiries, "engine", engine)
    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.com")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")
    ids = {token: str(uuid4()) for token in ROLES}

    def get_user(url, headers, timeout):
        token = headers["Authorization"].removeprefix("Bearer ")
        return httpx.Response(200, json={"id": ids[token], "app_metadata": {"sholit_role": ROLES[token]}}, request=httpx.Request("GET", url))

    monkeypatch.setattr(admin.httpx, "get", get_user)
    return engine


def call(method, path, token=None, **kwargs):
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    with TestClient(app) as client:
        return client.request(method, path, headers=headers, **kwargs)


def test_editor_overrides_hides_and_resets_a_block(engine):
    assert call("GET", "/api/v1/site-blocks").json() == {"items": []}

    saved = call("PUT", "/api/v1/admin/site-blocks/home.hero.lead", "editor", json={"text_en": "  New lead \r\n", "text_am": "አዲስ", "hidden": False})
    assert saved.status_code == 200, saved.text
    assert saved.json()["text_en"] == "New lead"

    hidden = call("PUT", "/api/v1/admin/site-blocks/home.hero.lead", "admin", json={"text_en": "", "text_am": None, "hidden": True})
    assert hidden.json()["hidden"] is True and hidden.json()["text_en"] is None

    items = call("GET", "/api/v1/site-blocks").json()["items"]
    assert [item["key"] for item in items] == ["home.hero.lead"]

    assert call("DELETE", "/api/v1/admin/site-blocks/home.hero.lead", "editor").status_code == 204
    assert call("GET", "/api/v1/site-blocks").json() == {"items": []}

    with inquiries.Session(engine) as session:
        actions = [event.action for event in session.scalars(select(AuditEvent))]
    assert actions.count("updated") == 2 and actions.count("deleted") == 1


def test_other_roles_and_anonymous_cannot_edit(engine):
    assert call("PUT", "/api/v1/admin/site-blocks/home.hero.lead", "hr", json={"text_en": "x"}).status_code == 403
    assert call("PUT", "/api/v1/admin/site-blocks/home.hero.lead", json={"text_en": "x"}).status_code == 401
    assert call("DELETE", "/api/v1/admin/site-blocks/home.hero.lead", "hr").status_code == 403


def test_keys_and_lengths_are_validated(engine):
    assert call("PUT", "/api/v1/admin/site-blocks/Bad Key!", "editor", json={"text_en": "x"}).status_code == 422
    assert call("PUT", "/api/v1/admin/site-blocks/home.hero.lead", "editor", json={"text_en": "x" * 4001}).status_code == 422
