"""Receive signed Resend replies addressed to inquiry-specific Reply-To aliases."""

import asyncio
import base64
import hashlib
import hmac
import json
import logging
import os
import re
import time
from datetime import datetime, timezone
from email.utils import parseaddr
from html.parser import HTMLParser
from uuid import UUID, uuid4

import httpx
from fastapi import APIRouter, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app import email_service, inquiries, notifications

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/webhooks", tags=["email"])
MAX_BODY_CHARS = 20_000
MAX_TIMESTAMP_AGE_SECONDS = 300


def inbound_domain() -> str | None:
    domain = os.getenv("SHOLIT_EMAIL_INBOUND_DOMAIN", "").strip().lower().rstrip(".")
    if not re.fullmatch(
        r"(?=.{1,253}\Z)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}",
        domain,
    ):
        return None
    return domain


def reply_tracking_configured() -> bool:
    return bool(
        email_service.provider() == "resend"
        and inbound_domain()
        and os.getenv("RESEND_WEBHOOK_SECRET", "").strip().startswith("whsec_")
    )


def reply_to_address(reference: UUID) -> str | None:
    domain = inbound_domain()
    if not domain:
        return None
    return f"inquiry+{reference.hex}@{domain}"


def _verify_signature(
    payload: bytes,
    message_id: str | None,
    timestamp: str | None,
    signatures: str | None,
    secret: str,
    *,
    now: float | None = None,
) -> bool:
    if not message_id or not timestamp or not signatures or not secret.startswith("whsec_"):
        return False
    try:
        timestamp_value = int(timestamp)
        key = base64.b64decode(secret.removeprefix("whsec_"), validate=True)
    except (ValueError, TypeError):
        return False
    if abs((time.time() if now is None else now) - timestamp_value) > MAX_TIMESTAMP_AGE_SECONDS:
        return False

    signed_content = f"{message_id}.{timestamp}.".encode() + payload
    expected = base64.b64encode(hmac.new(key, signed_content, hashlib.sha256).digest()).decode()
    for versioned_signature in signatures.split():
        version, separator, signature = versioned_signature.partition(",")
        if separator and version == "v1" and hmac.compare_digest(signature, expected):
            return True
    return False


def _inquiry_reference(event_data: dict, domain: str) -> UUID | None:
    for field in ("to", "received_for"):
        values = event_data.get(field)
        if not isinstance(values, list):
            continue
        for value in values:
            if not isinstance(value, str):
                continue
            address = parseaddr(value)[1].strip().lower()
            match = re.fullmatch(rf"inquiry\+([a-f0-9]{{32}})@{re.escape(domain)}", address)
            if match:
                return UUID(hex=match.group(1))
    return None


def _received_at(*values: object) -> datetime:
    for value in values:
        if not isinstance(value, str):
            continue
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            continue
        return parsed.replace(tzinfo=timezone.utc) if parsed.tzinfo is None else parsed
    return datetime.now(timezone.utc)


class _PlainText(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []

    def handle_data(self, data: str) -> None:
        self.parts.append(data)


def _plain_body(text: object, html: object) -> str:
    if isinstance(text, str) and text.strip():
        return text.strip()[:MAX_BODY_CHARS]
    if isinstance(html, str) and html:
        parser = _PlainText()
        parser.feed(html[:MAX_BODY_CHARS * 4])
        return "\n".join(part.strip() for part in parser.parts if part.strip())[:MAX_BODY_CHARS]
    return ""


def _fetch_received_email(email_id: str) -> dict:
    api_key = os.getenv("RESEND_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(503, "Resend inbound email is not configured.")
    try:
        response = httpx.get(
            f"https://api.resend.com/emails/receiving/{email_id}?html_format=cid",
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=10,
        )
        response.raise_for_status()
        result = response.json()
    except httpx.HTTPError:
        logger.warning("Could not retrieve received email %s from Resend", email_id)
        raise HTTPException(502, "Resend could not provide the received email content.") from None
    except ValueError:
        raise HTTPException(502, "Resend returned an invalid received-email response.") from None
    if not isinstance(result, dict):
        raise HTTPException(502, "Resend returned an invalid received-email response.")
    return result


@router.post("/resend", include_in_schema=False)
async def receive_resend_email(
    request: Request,
    svix_id: str | None = Header(default=None, alias="svix-id"),
    svix_timestamp: str | None = Header(default=None, alias="svix-timestamp"),
    svix_signature: str | None = Header(default=None, alias="svix-signature"),
) -> dict[str, bool]:
    secret = os.getenv("RESEND_WEBHOOK_SECRET", "").strip()
    if not secret:
        raise HTTPException(503, "Resend reply tracking is not configured.")
    payload = await request.body()
    if not _verify_signature(payload, svix_id, svix_timestamp, svix_signature, secret):
        raise HTTPException(400, "Invalid Resend webhook signature.")
    try:
        event = json.loads(payload)
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise HTTPException(400, "Invalid Resend webhook payload.") from None
    if not isinstance(event, dict) or event.get("type") != "email.received":
        return {"received": True, "tracked": False}

    data = event.get("data")
    if not isinstance(data, dict):
        raise HTTPException(400, "Invalid Resend email event.")
    email_id = data.get("email_id")
    domain = inbound_domain()
    if not isinstance(email_id, str) or not email_id or len(email_id) > 64:
        raise HTTPException(400, "Invalid Resend email identifier.")
    try:
        email_id = str(UUID(email_id))
    except ValueError:
        raise HTTPException(400, "Invalid Resend email identifier.") from None
    if domain is None:
        raise HTTPException(503, "Resend reply tracking is not configured.")
    reference = _inquiry_reference(data, domain)
    if reference is None:
        return {"received": True, "tracked": False}

    try:
        with Session(inquiries.engine) as session:
            existing = session.scalar(
                select(inquiries.InquiryResponse.id).where(
                    inquiries.InquiryResponse.resend_email_id == email_id
                )
            )
        if existing:
            return {"received": True, "tracked": True}
    except SQLAlchemyError:
        raise HTTPException(503, "Inquiry storage is currently unavailable.") from None

    received = await asyncio.to_thread(_fetch_received_email, email_id)
    sender = received.get("from") or data.get("from") or ""
    subject = received.get("subject") or data.get("subject") or "(no subject)"
    if not isinstance(sender, str) or not isinstance(subject, str):
        raise HTTPException(502, "Resend returned invalid email metadata.")
    body = _plain_body(received.get("text"), received.get("html"))
    reply = inquiries.InquiryResponse(
        id=uuid4(),
        inquiry_id=reference,
        resend_email_id=email_id,
        from_address=sender[:254],
        subject=subject[:500],
        body=body,
        received_at=_received_at(received.get("created_at"), data.get("created_at"), event.get("created_at")),
    )

    try:
        with Session(inquiries.engine) as session, session.begin():
            inquiry = session.get(inquiries.Submission, reference)
            if inquiry is None or inquiry.kind not in {"contact", "project"}:
                return {"received": True, "tracked": False}
            session.add(reply)
    except IntegrityError:
        try:
            with Session(inquiries.engine) as session:
                existing = session.scalar(
                    select(inquiries.InquiryResponse.id).where(
                        inquiries.InquiryResponse.resend_email_id == email_id
                    )
                )
            if existing:
                return {"received": True, "tracked": True}
        except SQLAlchemyError:
            raise HTTPException(503, "Inquiry storage is currently unavailable.") from None
        raise HTTPException(503, "Inquiry reply could not be stored.") from None
    except SQLAlchemyError:
        raise HTTPException(503, "Inquiry reply could not be stored.") from None

    await asyncio.to_thread(notifications.notify_staff_inquiry_reply, reference, email_id)
    return {"received": True, "tracked": True}
