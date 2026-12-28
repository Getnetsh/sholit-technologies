import httpx
import pytest

from app import email_service
from app.email_templates import TEMPLATES, render
from tests.test_local_auth import PASSWORD, add_account, call, engine, login  # noqa: F401  (engine is a fixture)


@pytest.fixture
def outbox(monkeypatch):
    sent = []
    monkeypatch.setenv("RESEND_API_KEY", "test-key")
    monkeypatch.setenv("SHOLIT_EMAIL_FROM", "Sholit Technologies <hello@sholit.com>")
    monkeypatch.delenv("SHOLIT_EMAIL_INBOUND_DOMAIN", raising=False)
    monkeypatch.delenv("RESEND_WEBHOOK_SECRET", raising=False)

    def post(url, *, headers, json, timeout):
        sent.append(json)
        return httpx.Response(200, json={"id": "test"}, request=httpx.Request("POST", url))

    monkeypatch.setattr(email_service.httpx, "post", post)
    return sent


def test_every_template_renders_subject_html_and_text():
    for template in TEMPLATES:
        email = render(template.key, {})
        assert email.subject and email.text.strip()
        assert email.html.startswith("<!doctype html>") and "sholit.com" in email.html
    marketing = render("marketing", {"headline": "Big <news>", "body": "Hi & welcome", "cta_label": "Go", "cta_url": "https://sholit.com"})
    assert "Big &lt;news&gt;" in marketing.html and "Unsubscribe" in marketing.html and "Unsubscribe" in marketing.text


def test_account_detail_email_change_unlock_and_sign_out(engine, outbox):
    add_account(engine, "boss@sholit.com", "super_admin")
    staff_id = add_account(engine, "worker@sholit.com", "employee")
    boss = login("boss@sholit.com").json()["access_token"]
    login("worker@sholit.com")
    for _ in range(5):
        login("worker@sholit.com", "wrong password here")

    detail = call("GET", f"/api/v1/admin/staff-logins/{staff_id}/details", boss).json()
    assert detail["account"]["locked_until"] is not None
    assert detail["account"]["active_sessions"] == 1 and len(detail["sessions"]) == 1
    assert any(item["action"] == "login" and item["outcome"] == "failure" for item in detail["activity"])

    changed = call("PATCH", f"/api/v1/admin/staff-logins/{staff_id}", boss,
                   json={"email": "New.Worker@sholit.com", "name": "New Worker", "unlock": True})
    assert changed.status_code == 200, changed.text
    assert changed.json()["email"] == "new.worker@sholit.com" and changed.json()["locked_until"] is None
    assert outbox[-1]["to"] == ["worker@sholit.com"] and "email was changed" in outbox[-1]["subject"]
    assert login("new.worker@sholit.com").status_code == 200

    taken = call("PATCH", f"/api/v1/admin/staff-logins/{staff_id}", boss, json={"email": "boss@sholit.com"})
    assert taken.status_code == 409

    assert call("POST", f"/api/v1/admin/staff-logins/{staff_id}/sign-out", boss).status_code == 204
    assert call("GET", f"/api/v1/admin/staff-logins/{staff_id}/details", boss).json()["sessions"] == []


def test_password_reset_link_flow(engine, outbox):
    staff_id = add_account(engine, "worker@sholit.com", "employee")
    worker = login("worker@sholit.com").json()["access_token"]

    assert call("POST", "/api/v1/auth/password-reset", json={"email": "nobody@sholit.com"}).status_code == 202
    assert outbox == []
    assert call("POST", "/api/v1/auth/password-reset", json={"email": "Worker@sholit.com"}).status_code == 202
    mail = outbox[-1]
    assert mail["subject"] == "Reset your Sholit password" and mail["to"] == ["worker@sholit.com"]
    token = mail["text"].split("set-password?token=")[1].split()[0]

    new_password = "a brand new long password"
    assert call("POST", "/api/v1/auth/password-reset/confirm", json={"token": token, "password": "short"}).status_code == 422
    assert call("POST", "/api/v1/auth/password-reset/confirm", json={"token": token, "password": new_password}).status_code == 204
    assert outbox[-1]["subject"] == "Your Sholit password was changed"
    assert call("POST", "/api/v1/auth/password-reset/confirm", json={"token": token, "password": new_password}).status_code == 400
    assert call("GET", "/api/v1/auth/me", worker).status_code == 401  # Old sessions are signed out.
    assert login("worker@sholit.com", new_password).status_code == 200
    assert login("worker@sholit.com", PASSWORD).status_code == 401
    assert staff_id


def test_admin_cannot_reset_super_admin_and_email_must_be_configured(engine, monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    boss_id = add_account(engine, "boss@sholit.com", "super_admin")
    add_account(engine, "admin@sholit.com", "admin")
    staff_id = add_account(engine, "worker@sholit.com", "employee")
    admin = login("admin@sholit.com").json()["access_token"]
    assert call("POST", f"/api/v1/admin/staff-logins/{boss_id}/send-reset", admin).status_code == 403
    not_configured = call("POST", f"/api/v1/admin/staff-logins/{staff_id}/send-reset", admin)
    assert not_configured.status_code == 503 and "temporary password" in not_configured.json()["detail"]


def test_email_admin_preview_test_and_broadcast(engine, outbox):
    add_account(engine, "boss@sholit.com", "super_admin")
    add_account(engine, "worker@sholit.com", "employee")
    boss = login("boss@sholit.com").json()["access_token"]
    worker = login("worker@sholit.com").json()["access_token"]
    assert call("GET", "/api/v1/admin/email", worker).status_code == 403
    overview = call("GET", "/api/v1/admin/email", boss).json()
    assert overview["configured"] is True and len(overview["templates"]) == len(TEMPLATES)
    assert overview["reply_tracking_configured"] is False

    preview = call("POST", "/api/v1/admin/email/preview", boss, json={"template": "announcement", "context": {"headline": "Maintenance"}}).json()
    assert preview["subject"] == "Maintenance"
    assert call("POST", "/api/v1/admin/email/test", boss, json={"template": "password_reset"}).json()["sent_to"] == "boss@sholit.com"
    assert outbox[-1]["subject"].startswith("[Test]")

    bad_link = call("POST", "/api/v1/admin/email/broadcast", boss, json={
        "template": "marketing", "context": {"headline": "Hi", "body": "Body", "cta_url": "javascript:alert(1)"}, "recipients": ["a@example.com"]})
    assert bad_link.status_code == 422
    sent = call("POST", "/api/v1/admin/email/broadcast", boss, json={
        "template": "marketing", "context": {"headline": "New product", "body": "Have a look.", "cta_label": "See it", "cta_url": "/products"},
        "recipients": ["A@example.com", "a@example.com"], "include_all_staff": True})
    assert sent.json() == {"sent": 3, "failed": []}
    marketing = [mail for mail in outbox if mail["subject"] == "New product"]
    assert sorted(mail["to"][0] for mail in marketing) == ["a@example.com", "boss@sholit.com", "worker@sholit.com"]
    assert all("List-Unsubscribe" in mail["headers"] for mail in marketing)
    assert "https://sholit.com/products" in marketing[0]["html"]


def test_resend_send_supports_inquiry_specific_reply_to(outbox):
    email_service.send(
        "visitor@example.com",
        render("announcement", {"headline": "Reply", "body": "Thanks."}),
        reply_to_override="inquiry+123@replies.resend.app",
    )
    assert outbox[-1]["reply_to"] == "inquiry+123@replies.resend.app"


def test_smtp_sending_builds_a_proper_multipart_message(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.delenv("SHOLIT_EMAIL_FROM", raising=False)
    monkeypatch.delenv("SHOLIT_NOTIFICATION_FROM", raising=False)
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_USERNAME", "sender@gmail.com")
    monkeypatch.setenv("SMTP_PASSWORD", "abcd efgh ijkl mnop")
    monkeypatch.setenv("SHOLIT_EMAIL_REPLY_TO", "support@sholit.com")
    calls = {}

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            calls["server"] = (host, port)
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False
        def starttls(self, context):
            calls["tls"] = True
        def login(self, user, password):
            calls["login"] = (user, password)
        def send_message(self, message):
            calls["message"] = message

    monkeypatch.setattr(email_service.smtplib, "SMTP", FakeSMTP)
    assert email_service.provider() == "smtp"
    email_service.send("person@example.com", render("marketing", {"headline": "Hi", "body": "News"}),
                       unsubscribe_url="mailto:hello@sholit.com?subject=Unsubscribe")
    message = calls["message"]
    assert calls["server"] == ("smtp.gmail.com", 587) and calls["tls"]
    assert calls["login"] == ("sender@gmail.com", "abcdefghijklmnop")
    assert message["From"] == "Sholit Technologies <sender@gmail.com>" and message["Reply-To"] == "support@sholit.com"
    assert message["List-Unsubscribe"] and message["Message-ID"].endswith("@gmail.com>")
    assert [part.get_content_type() for part in message.iter_parts()] == ["text/plain", "text/html"]

    email_service.send(
        "person@example.com",
        render("announcement", {"headline": "Reply", "body": "Thanks for reaching out."}),
        from_address_override="Sholit Technologies <info@sholit.com>",
        reply_to_override="inquiry+123@replies.resend.app",
    )
    assert calls["message"]["From"] == "Sholit Technologies <info@sholit.com>"
    assert calls["message"]["Reply-To"] == "inquiry+123@replies.resend.app"
    assert calls["message"]["Message-ID"].endswith("@sholit.com>")


def test_smtp_login_failure_is_reported_clearly(monkeypatch):
    import smtplib
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_USERNAME", "sender@gmail.com")
    monkeypatch.setenv("SMTP_PASSWORD", "wrong")

    class Refusing:
        def __init__(self, *args, **kwargs): pass
        def __enter__(self): return self
        def __exit__(self, *args): return False
        def starttls(self, context): pass
        def login(self, user, password): raise smtplib.SMTPAuthenticationError(535, b"bad credentials")

    monkeypatch.setattr(email_service.smtplib, "SMTP", Refusing)
    with pytest.raises(email_service.EmailFailed, match="app password"):
        email_service.send("person@example.com", render("password_reset", {}))


def test_new_account_gets_welcome_email_then_temporary_password_email(engine, outbox):
    add_account(engine, "boss@sholit.com", "super_admin")
    boss = login("boss@sholit.com").json()["access_token"]

    created = call("POST", "/api/v1/admin/staff-logins", boss, json={"email": "abebe@sholit.com", "name": "Abebe", "role": "employee"})
    assert created.status_code == 201 and created.json()["emailed"] is True
    temporary = created.json()["temporary_password"]
    welcome, secret = outbox[-2], outbox[-1]
    assert welcome["to"] == secret["to"] == ["abebe@sholit.com"]
    assert welcome["subject"] == "Your Sholit account is ready"
    assert "abebe@sholit.com" in welcome["text"] and "/admin" in welcome["text"] and temporary not in welcome["text"]
    assert secret["subject"] == "Your temporary Sholit password"
    assert temporary in secret["text"] and temporary in secret["html"] and "What to do next" in secret["text"]

    reset = call("PATCH", f"/api/v1/admin/staff-logins/{created.json()['id']}", boss, json={"generate_password": True})
    assert reset.json()["emailed"] is True
    assert outbox[-1]["subject"] == "Your temporary Sholit password"
    assert reset.json()["temporary_password"] in outbox[-1]["text"] and "new temporary password" in outbox[-1]["text"]


def test_account_is_created_even_when_email_is_not_configured(engine, monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.delenv("SMTP_HOST", raising=False)
    add_account(engine, "boss@sholit.com", "super_admin")
    boss = login("boss@sholit.com").json()["access_token"]
    created = call("POST", "/api/v1/admin/staff-logins", boss, json={"email": "new@sholit.com", "role": "employee"})
    assert created.status_code == 201 and created.json()["emailed"] is False and created.json()["temporary_password"]
