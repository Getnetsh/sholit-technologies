import base64
import hashlib
import hmac
import json
import time
from datetime import datetime, timezone
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import admin, email_service, inquiries, resend_inbound
from app.main import app


def _signed_request(
    event: dict,
    secret: str,
    *,
    signature: str | None = None,
    message_id: str = "msg_inbound_test",
):
    payload = json.dumps(event, separators=(",", ":")).encode()
    timestamp = str(int(time.time()))
    if signature is None:
        key = base64.b64decode(secret.removeprefix("whsec_"))
        signed = f"{message_id}.{timestamp}.".encode() + payload
        signature = base64.b64encode(hmac.new(key, signed, hashlib.sha256).digest()).decode()
    return payload, {
        "svix-id": message_id,
        "svix-timestamp": timestamp,
        "svix-signature": f"v1,{signature}",
    }


def _database(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    inquiries.Base.metadata.create_all(engine)
    monkeypatch.setattr(inquiries, "engine", engine)
    return engine


def test_received_resend_reply_is_linked_and_notified_once(monkeypatch):
    engine = _database(monkeypatch)
    monkeypatch.setenv("RESEND_API_KEY", "re_test")
    monkeypatch.setenv("RESEND_WEBHOOK_SECRET", "whsec_" + base64.b64encode(b"test signing key").decode())
    monkeypatch.setenv("SHOLIT_EMAIL_INBOUND_DOMAIN", "replies.resend.app")
    monkeypatch.setenv("SHOLIT_NOTIFICATION_TO", "staff@sholit.com")
    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.com")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")
    monkeypatch.setattr(email_service, "configured", lambda: True)
    notifications = []
    monkeypatch.setattr(email_service, "send_quietly", lambda *args, **kwargs: notifications.append((args, kwargs)) or True)

    reference = uuid4()
    email_id = str(uuid4())
    with Session(engine) as session:
        session.add(inquiries.Submission(
            id=reference,
            kind="contact",
            details={"name": "A Visitor", "email": "visitor@example.com"},
            created_at=datetime.now(timezone.utc),
        ))
        session.commit()

    resend_calls = []

    def get_received_email(url, *, headers, timeout):
        resend_calls.append(url)
        assert headers["Authorization"] == "Bearer re_test"
        return httpx.Response(200, json={
            "id": email_id,
            "from": "Visitor <visitor@example.com>",
            "subject": "Re: Project question",
            "text": "Thanks for your response. I can meet tomorrow.",
            "created_at": "2026-12-28T15:00:00Z",
        }, request=httpx.Request("GET", url))

    monkeypatch.setattr(resend_inbound.httpx, "get", get_received_email)
    webhook_secret = "whsec_" + base64.b64encode(b"test signing key").decode()
    event = {
        "type": "email.received",
        "created_at": "2026-12-28T15:00:01Z",
        "data": {
            "email_id": email_id,
            "from": "visitor@example.com",
            "to": [f"inquiry+{reference.hex}@replies.resend.app"],
            "subject": "Re: Project question",
        },
    }
    payload, headers = _signed_request(event, webhook_secret)

    monkeypatch.setattr(admin, "verified_role", lambda credentials: "support_manager")
    with TestClient(app) as client:
        received = client.post("/api/v1/webhooks/resend", content=payload, headers=headers)
        assert received.status_code == 200
        assert received.json() == {"received": True, "tracked": True}

        duplicate_payload, duplicate_headers = _signed_request(
            event,
            webhook_secret,
            message_id="msg_inbound_retry",
        )
        duplicate = client.post("/api/v1/webhooks/resend", content=duplicate_payload, headers=duplicate_headers)
        assert duplicate.status_code == 200
        assert duplicate.json() == {"received": True, "tracked": True}

        page = client.get("/api/v1/admin/inquiries", headers={"Authorization": "Bearer support_manager"})
        replies = client.get(
            f"/api/v1/admin/inquiries/{reference}/replies",
            headers={"Authorization": "Bearer support_manager"},
        )

    assert len(resend_calls) == 1
    assert len(notifications) == 1
    assert page.status_code == 200
    assert page.json()["items"][0]["reply_count"] == 1
    assert page.json()["items"][0]["latest_reply_at"] == "2026-12-28T15:00:00"
    assert replies.status_code == 200
    assert replies.json()["total"] == 1
    assert replies.json()["items"][0]["from_address"] == "Visitor <visitor@example.com>"
    assert "meet tomorrow" in replies.json()["items"][0]["body"]
    engine.dispose()


def test_resend_webhook_rejects_invalid_signature_and_ignores_other_mail(monkeypatch):
    engine = _database(monkeypatch)
    webhook_secret = "whsec_" + base64.b64encode(b"test signing key").decode()
    monkeypatch.setenv("RESEND_WEBHOOK_SECRET", webhook_secret)
    monkeypatch.setenv("SHOLIT_EMAIL_INBOUND_DOMAIN", "replies.resend.app")

    event = {
        "type": "email.received",
        "data": {
            "email_id": str(uuid4()),
            "to": ["support@replies.resend.app"],
        },
    }
    payload, invalid_headers = _signed_request(event, webhook_secret, signature="invalid")

    with TestClient(app) as client:
        invalid = client.post("/api/v1/webhooks/resend", content=payload, headers=invalid_headers)
        ignored_payload, ignored_headers = _signed_request(event, webhook_secret)
        ignored = client.post("/api/v1/webhooks/resend", content=ignored_payload, headers=ignored_headers)

    assert invalid.status_code == 400
    assert ignored.status_code == 200
    assert ignored.json() == {"received": True, "tracked": False}
    engine.dispose()
