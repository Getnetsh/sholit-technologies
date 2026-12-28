from datetime import datetime, timezone
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import admin, email_service, inquiries
from app.main import app


def test_inquiry_access_depends_on_verified_app_metadata(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    monkeypatch.setattr(inquiries, "engine", engine)
    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.com")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")

    def get_user(url, *, headers, timeout):
        assert url == "https://auth.example.com/auth/v1/user"
        assert headers["apikey"] == "test-key"
        token = headers["Authorization"].removeprefix("Bearer ")
        request = httpx.Request("GET", url)
        if token == "expired":
            return httpx.Response(401, request=request)
        return httpx.Response(
            200,
            json={"id": "12345678-1234-4234-8234-123456789abc", "app_metadata": {"sholit_role": token}, "user_metadata": {"sholit_role": "admin"}},
            request=request,
        )

    monkeypatch.setattr(admin.httpx, "get", get_user)
    path = "/api/v1/admin/inquiries"
    with TestClient(app) as client:
        assert client.get(path).status_code == 401
        assert client.get(path, headers={"Authorization": "Bearer expired"}).status_code == 401
        assert client.get(path, headers={"Authorization": "Bearer hr_manager"}).status_code == 403
        result = client.get(path, headers={"Authorization": "Bearer support_manager"})
        assert result.status_code == 200
        assert result.json() == {"items": [], "has_next_page": False}
        assert result.headers["cache-control"] == "no-store"
    engine.dispose()


def test_staff_can_reply_to_a_stored_inquiry_from_sholit_address(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    inquiries.Base.metadata.create_all(engine)
    monkeypatch.setattr(inquiries, "engine", engine)
    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.com")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")
    monkeypatch.setenv("SHOLIT_EMAIL_INBOUND_DOMAIN", "replies.resend.app")
    monkeypatch.setenv("RESEND_WEBHOOK_SECRET", "whsec_test")

    def get_user(url, *, headers, timeout):
        token = headers["Authorization"].removeprefix("Bearer ")
        return httpx.Response(
            200,
            json={"id": "12345678-1234-4234-8234-123456789abc", "app_metadata": {"sholit_role": token}},
            request=httpx.Request("GET", url),
        )

    sent = []
    monkeypatch.setattr(admin.httpx, "get", get_user)
    monkeypatch.setattr(email_service, "configured", lambda: True)
    monkeypatch.setattr(email_service, "provider", lambda: "resend")
    monkeypatch.setattr(email_service, "send", lambda to, email, **options: sent.append((to, email, options)))

    reference = uuid4()
    with Session(engine) as session:
        session.add(inquiries.Submission(
            id=reference,
            kind="contact",
            details={"name": "A User", "email": "visitor@example.com"},
            created_at=datetime.now(timezone.utc),
        ))
        session.commit()

    path = f"/api/v1/admin/inquiries/{reference}/reply"
    with TestClient(app) as client:
        unauthorized = client.post(path, json={"subject": "Re: Hello", "message": "Thanks for writing."})
        denied = client.post(path, headers={"Authorization": "Bearer hr_manager"}, json={
            "subject": "Re: Hello", "message": "Thanks for writing.",
        })
        sent_response = client.post(
            path,
            headers={"Authorization": "Bearer support_manager"},
            json={"subject": "Re: Hello", "message": "Thanks <again> for writing."},
        )
        invalid_subject = client.post(
            path,
            headers={"Authorization": "Bearer support_manager"},
            json={"subject": "Bad\nSubject", "message": "Thanks for writing."},
        )

    assert unauthorized.status_code == 401
    assert denied.status_code == 403
    assert sent_response.status_code == 200
    assert sent_response.json() == {
        "sent_to": "visitor@example.com",
        "from": "Sholit Technologies <info@sholit.com>",
        "reply_tracking": True,
    }
    assert len(sent) == 1
    recipient, email, options = sent[0]
    assert recipient == "visitor@example.com"
    assert email.subject == "Re: Hello"
    assert "Thanks &lt;again&gt; for writing." in email.html
    assert options == {
        "from_address_override": "Sholit Technologies <info@sholit.com>",
        "tag": "inquiry-reply",
        "reply_to_override": f"inquiry+{reference.hex}@replies.resend.app",
    }
    assert invalid_subject.status_code == 422
    engine.dispose()


def test_inquiry_reply_rejects_missing_inquiries_and_unconfigured_email(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    inquiries.Base.metadata.create_all(engine)
    monkeypatch.setattr(inquiries, "engine", engine)
    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.com")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")

    def get_user(url, *, headers, timeout):
        return httpx.Response(
            200,
            json={"id": "12345678-1234-4234-8234-123456789abc", "app_metadata": {"sholit_role": "admin"}},
            request=httpx.Request("GET", url),
        )

    monkeypatch.setattr(admin.httpx, "get", get_user)
    headers = {"Authorization": "Bearer admin"}
    body = {"subject": "Re: Hello", "message": "Thanks for writing."}
    monkeypatch.setattr(email_service, "configured", lambda: False)

    with TestClient(app) as client:
        missing = client.post(f"/api/v1/admin/inquiries/{uuid4()}/reply", headers=headers, json=body)
        assert missing.status_code == 503

        monkeypatch.setattr(email_service, "configured", lambda: True)
        not_found = client.post(f"/api/v1/admin/inquiries/{uuid4()}/reply", headers=headers, json=body)
        assert not_found.status_code == 404

    engine.dispose()
