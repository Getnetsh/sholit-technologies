"""Send branded email through Resend or any SMTP server (for example Gmail).

Configuration (server .env), choose one:
  Resend:  RESEND_API_KEY        key from resend.com, after verifying the sholit.com domain there
  SMTP:    SMTP_HOST, SMTP_PORT (587 = STARTTLS, 465 = SSL), SMTP_USERNAME, SMTP_PASSWORD
Both:
  SHOLIT_EMAIL_FROM   for example "Sholit Technologies <hello@sholit.com>"; with Gmail it must be
                      the Gmail address itself (falls back to SHOLIT_NOTIFICATION_FROM, then SMTP_USERNAME)
  SHOLIT_EMAIL_REPLY_TO  optional reply address, for example "support@sholit.com"
  SHOLIT_EMAIL_INBOUND_DOMAIN  Resend receiving domain used for inquiry-specific reply addresses
  RESEND_WEBHOOK_SECRET  signing secret for the Resend email.received webhook
SMTP is used when SMTP_HOST is set; otherwise Resend.
"""

import logging
import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formatdate, make_msgid, parseaddr

import httpx

from app.email_templates import Email

logger = logging.getLogger(__name__)


class EmailNotConfigured(RuntimeError):
    pass


class EmailFailed(RuntimeError):
    pass


def smtp_settings() -> dict | None:
    host = os.getenv("SMTP_HOST", "").strip()
    if not host:
        return None
    return {
        "host": host,
        "port": int(os.getenv("SMTP_PORT", "587").strip() or 587),
        "username": os.getenv("SMTP_USERNAME", "").strip(),
        "password": os.getenv("SMTP_PASSWORD", "").replace(" ", "").strip(),  # Gmail shows app passwords in groups of four.
    }


def sender() -> str:
    explicit = (os.getenv("SHOLIT_EMAIL_FROM") or os.getenv("SHOLIT_NOTIFICATION_FROM") or "").strip()
    if explicit:
        return explicit
    smtp = smtp_settings()
    return f"Sholit Technologies <{smtp['username']}>" if smtp and smtp["username"] else ""


def provider() -> str | None:
    smtp = smtp_settings()
    if smtp:
        return "smtp" if smtp["username"] and smtp["password"] and sender() else None
    return "resend" if os.getenv("RESEND_API_KEY", "").strip() and sender() else None


def configured() -> bool:
    return provider() is not None


NOT_CONFIGURED = "Email sending is not set up yet. Add the email settings to the server's .env file (see the Email page)."


def send_smtp(
    to: str,
    email: Email,
    *,
    unsubscribe_url: str | None,
    tag: str,
    from_address_override: str | None = None,
    reply_to_override: str | None = None,
) -> None:
    smtp = smtp_settings()
    from_address = from_address_override or sender()
    message = EmailMessage()
    message["From"] = from_address
    message["To"] = to
    message["Subject"] = email.subject
    message["Date"] = formatdate(localtime=False)
    domain = parseaddr(from_address)[1].rpartition("@")[2] or "sholit.com"
    message["Message-ID"] = make_msgid(domain=domain)
    reply_to = (reply_to_override or os.getenv("SHOLIT_EMAIL_REPLY_TO", "")).strip()
    if reply_to:
        message["Reply-To"] = reply_to
    if unsubscribe_url:
        message["List-Unsubscribe"] = f"<{unsubscribe_url}>"
    message["X-Sholit-Category"] = tag
    message.set_content(email.text)
    message.add_alternative(email.html, subtype="html")
    try:
        if smtp["port"] == 465:
            client = smtplib.SMTP_SSL(smtp["host"], smtp["port"], timeout=15, context=ssl.create_default_context())
        else:
            client = smtplib.SMTP(smtp["host"], smtp["port"], timeout=15)
        with client:
            if smtp["port"] != 465:
                client.starttls(context=ssl.create_default_context())
            client.login(smtp["username"], smtp["password"])
            client.send_message(message)
    except smtplib.SMTPAuthenticationError:
        logger.warning("SMTP login failed for %s", smtp["host"])
        raise EmailFailed("The mail server refused the login. Check SMTP_USERNAME and SMTP_PASSWORD (use an app password for Gmail).") from None
    except (smtplib.SMTPException, OSError) as error:
        logger.warning("SMTP send failed: %s", type(error).__name__)
        raise EmailFailed("The mail server did not accept the message. Try again shortly.") from None


def send(
    to: str,
    email: Email,
    *,
    idempotency_key: str | None = None,
    unsubscribe_url: str | None = None,
    tag: str = "transactional",
    from_address_override: str | None = None,
    reply_to_override: str | None = None,
) -> None:
    method = provider()
    if method is None:
        raise EmailNotConfigured(NOT_CONFIGURED)
    if method == "smtp":
        send_smtp(
            to,
            email,
            unsubscribe_url=unsubscribe_url,
            tag=tag,
            from_address_override=from_address_override,
            reply_to_override=reply_to_override,
        )
        return
    key = os.getenv("RESEND_API_KEY", "").strip()
    from_address = from_address_override or sender()
    payload: dict = {"from": from_address, "to": [to], "subject": email.subject, "html": email.html, "text": email.text,
                     "tags": [{"name": "category", "value": tag}]}
    reply_to = (reply_to_override or os.getenv("SHOLIT_EMAIL_REPLY_TO", "")).strip()
    if reply_to:
        payload["reply_to"] = reply_to
    if unsubscribe_url:
        # One-click unsubscribe headers help bulk mail reach the inbox (Gmail and Yahoo require them).
        payload["headers"] = {"List-Unsubscribe": f"<{unsubscribe_url}>"}
    headers = {"Authorization": f"Bearer {key}"}
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key[:256]
    try:
        response = httpx.post("https://api.resend.com/emails", headers=headers, json=payload, timeout=10)
        response.raise_for_status()
    except httpx.HTTPStatusError as error:
        logger.warning("Resend rejected an email (%s): %s", error.response.status_code, error.response.text[:300])
        raise EmailFailed(f"The email service rejected the message ({error.response.status_code}).") from None
    except httpx.HTTPError:
        logger.warning("Could not reach the email service")
        raise EmailFailed("The email service could not be reached. Try again shortly.") from None


def send_quietly(to: str, email: Email, **options) -> bool:
    """Send without raising; for notices that must never block the main action."""
    try:
        send(to, email, **options)
        return True
    except (EmailNotConfigured, EmailFailed):
        return False
