from uuid import uuid4

import httpx
from fastapi import BackgroundTasks
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app import inquiries, notifications


def test_contact_queues_alert_after_commit_without_sharing_contact_data(monkeypatch):
    database = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", database)
    inquiries.initialize_local_database()
    monkeypatch.setenv("RESEND_API_KEY", "test-key")
    monkeypatch.setenv("SHOLIT_NOTIFICATION_FROM", "alerts@example.com")
    monkeypatch.setenv("SHOLIT_NOTIFICATION_TO", "staff@example.com")

    sent = []

    def send(url, *, headers, json, timeout):
        sent.append((headers, json))
        return httpx.Response(503, request=httpx.Request("POST", url))

    monkeypatch.setattr(notifications.httpx, "post", send)
    jobs = BackgroundTasks()
    receipt = inquiries.contact(inquiries.Contact(
        name="Example User", email="visitor@example.com", subject="Private subject",
        message="Private inquiry details.", consent=True,
    ), jobs)
    assert not sent
    with Session(database) as session:
        assert session.scalar(select(inquiries.Submission.id)) == receipt.reference
    task, = jobs.tasks
    task.func(*task.args, **task.kwargs)
    headers, payload = sent[0]
    assert headers["Idempotency-Key"] == f"sholit-inquiry-{receipt.reference}"
    assert payload["to"] == ["staff@example.com"]
    assert str(receipt.reference) in payload["text"]
    assert "visitor@example.com" not in str(payload)
    with Session(database) as session:
        assert session.scalar(select(inquiries.Submission.id)) == receipt.reference
    database.dispose()


def test_notifications_are_disabled_without_configuration(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)

    def unexpected_request(*args, **kwargs):
        raise AssertionError("Unconfigured notifications must not make network requests.")

    monkeypatch.setattr(notifications.httpx, "post", unexpected_request)
    notifications.notify_staff("project", uuid4())
