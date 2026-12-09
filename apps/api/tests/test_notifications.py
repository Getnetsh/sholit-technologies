from uuid import uuid4

import httpx
from fastapi import BackgroundTasks
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app import email_service, inquiries, notifications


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

    monkeypatch.setattr(email_service.httpx, "post", send)
    jobs = BackgroundTasks()
    receipt = inquiries.contact(inquiries.Contact(
        name="Example User", email="visitor@example.com", subject="Private subject",
        message="Private inquiry details.", consent=True,
    ), jobs)
    assert not sent
    with Session(database) as session:
        assert session.scalar(select(inquiries.Submission.id)) == receipt.reference
    staff_task, visitor_task = jobs.tasks
    staff_task.func(*staff_task.args, **staff_task.kwargs)
    headers, payload = sent[0]
    assert headers["Idempotency-Key"] == f"sholit-inquiry-{receipt.reference}"
    assert payload["to"] == ["staff@example.com"]
    assert str(receipt.reference) in payload["text"]
    assert "visitor@example.com" not in str(payload)
    assert "Private inquiry details" not in payload["html"]
    visitor_task.func(*visitor_task.args, **visitor_task.kwargs)
    _, receipt_mail = sent[1]
    assert receipt_mail["to"] == ["visitor@example.com"]
    assert receipt_mail["subject"].startswith("We received your contact message")
    assert "Private inquiry details" not in str(receipt_mail)
    with Session(database) as session:
        assert session.scalar(select(inquiries.Submission.id)) == receipt.reference
    database.dispose()


def test_notifications_are_disabled_without_configuration(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)

    def unexpected_request(*args, **kwargs):
        raise AssertionError("Unconfigured notifications must not make network requests.")

    monkeypatch.setattr(email_service.httpx, "post", unexpected_request)
    notifications.notify_staff("project", uuid4())


def test_application_mail_sends_receipt_and_private_staff_alert(monkeypatch):
    monkeypatch.setattr(email_service, "configured", lambda: True)
    monkeypatch.setenv("SHOLIT_NOTIFICATION_TO", "hiring@example.com")
    sent = []
    monkeypatch.setattr(email_service, "send_quietly", lambda recipient, email, **_: sent.append((recipient, email)))
    reference = uuid4()

    notifications.notify_application_staff(reference)
    notifications.confirm_application(reference, "candidate@example.com", "Engineer")

    assert [recipient for recipient, _ in sent] == ["hiring@example.com", "candidate@example.com"]
    staff, applicant = [email for _, email in sent]
    assert "/admin/applications" in staff.text
    assert "candidate@example.com" not in staff.html
    assert "/admin/applications" not in applicant.text
    assert "Engineer" in applicant.subject and "Engineer" in applicant.text
    assert str(reference) in staff.text and str(reference) in applicant.text


def test_decision_email_uses_candidate_outcome_and_reference(monkeypatch):
    sent = []
    monkeypatch.setattr(
        email_service, "send_quietly",
        lambda recipient, email, **_: sent.append((recipient, email)) or True,
    )
    reference = uuid4()
    for outcome in ("accepted", "declined"):
        assert notifications.send_application_decision(reference, "candidate@example.com", "Engineer", outcome)

    accepted, declined = [email for _, email in sent]
    assert "next steps" in accepted.text
    assert "not to move forward" in declined.text
    assert all(
        recipient == "candidate@example.com" and "Engineer" in email.text and str(reference) in email.text
        for recipient, email in sent
    )
