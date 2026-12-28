"""Admin endpoints for email: template gallery, previews, test sends, and announcements."""

import re
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import email_service, inquiries, resend_inbound
from app.admin import bearer
from app.email_templates import SITE, TEMPLATE_KEYS, TEMPLATES, render
from app.links import safe_link
from app.local_auth import PRIVILEGED_ROLES, StaffLogin, current_user

router = APIRouter(prefix="/api/v1/admin/email", tags=["email"])
EMAIL = re.compile(r"^[^@\s]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,}$")
MAX_RECIPIENTS = 200


def email_admin(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> dict:
    user = current_user(credentials)
    metadata = user.get("app_metadata") if isinstance(user.get("app_metadata"), dict) else {}
    if metadata.get("sholit_role") not in PRIVILEGED_ROLES:
        raise HTTPException(403, "Only administrators can send email.")
    return user


Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)]


class TemplateContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subject: Annotated[str, StringConstraints(strip_whitespace=True, max_length=150)] = ""
    preheader: Annotated[str, StringConstraints(strip_whitespace=True, max_length=150)] = ""
    headline: Annotated[str, StringConstraints(strip_whitespace=True, max_length=150)] = ""
    body: Text = ""
    cta_label: Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)] = ""
    cta_url: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""
    name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = ""

    @field_validator("cta_url")
    @classmethod
    def safe_cta(cls, value: str) -> str:
        if not value:
            return value
        if value.startswith("/") and safe_link(value):
            return SITE + value
        if value.startswith("https://") and safe_link(value):
            return value
        raise ValueError("The button link must be a full https:// address or a path on sholit.com.")


class PreviewRequest(BaseModel):
    template: str
    context: TemplateContext = Field(default_factory=TemplateContext)

    @field_validator("template")
    @classmethod
    def known(cls, value: str) -> str:
        if value not in TEMPLATE_KEYS:
            raise ValueError("Unknown email template.")
        return value


class BroadcastRequest(BaseModel):
    template: Literal["announcement", "marketing"]
    context: TemplateContext
    recipients: list[str] = Field(default_factory=list, max_length=MAX_RECIPIENTS)
    include_all_staff: bool = False

    @field_validator("recipients")
    @classmethod
    def valid_recipients(cls, values: list[str]) -> list[str]:
        cleaned = []
        for value in values:
            value = value.strip().lower()
            if not value:
                continue
            if not EMAIL.fullmatch(value):
                raise ValueError(f"Not a valid email address: {value[:80]}")
            cleaned.append(value)
        return list(dict.fromkeys(cleaned))


@router.get("")
def overview(_: Annotated[dict, Depends(email_admin)]) -> dict:
    return {
        "configured": email_service.configured(),
        "sender": email_service.sender() or None,
        "provider": email_service.provider(),
        "reply_tracking_configured": resend_inbound.reply_tracking_configured(),
        "templates": [template.__dict__ for template in TEMPLATES],
    }


@router.post("/preview")
def preview(request: PreviewRequest, _: Annotated[dict, Depends(email_admin)]) -> dict:
    email = render(request.template, request.context.model_dump())
    return {"subject": email.subject, "html": email.html, "text": email.text}


@router.post("/test")
def send_test(request: PreviewRequest, user: Annotated[dict, Depends(email_admin)]) -> dict:
    address = user.get("email")
    if not address:
        raise HTTPException(422, "Your account has no email address to send a test to.")
    email = render(request.template, request.context.model_dump())
    try:
        email_service.send(address, email.__class__(f"[Test] {email.subject}", email.html, email.text), tag="test")
    except email_service.EmailNotConfigured as error:
        raise HTTPException(503, str(error)) from None
    except email_service.EmailFailed as error:
        raise HTTPException(502, str(error)) from None
    return {"sent_to": address}


@router.post("/broadcast")
def broadcast(request: BroadcastRequest, _: Annotated[dict, Depends(email_admin)]) -> dict:
    if not request.context.headline or not request.context.body:
        raise HTTPException(422, "Add a headline and a message before sending.")
    if not email_service.configured():
        raise HTTPException(503, email_service.NOT_CONFIGURED)
    recipients = list(request.recipients)
    if request.include_all_staff:
        try:
            with Session(inquiries.engine) as session:
                recipients += [row for row in session.scalars(select(StaffLogin.email).where(StaffLogin.active.is_(True)))]
        except SQLAlchemyError:
            raise HTTPException(503, "Staff accounts are unavailable.") from None
    recipients = list(dict.fromkeys(address.lower() for address in recipients))
    if not recipients:
        raise HTTPException(422, "Add at least one recipient.")
    if len(recipients) > MAX_RECIPIENTS:
        raise HTTPException(422, f"Send to at most {MAX_RECIPIENTS} people at a time.")
    batch = uuid4()
    sent, failed = 0, []
    unsubscribe = "mailto:hello@sholit.com?subject=Unsubscribe" if request.template == "marketing" else None
    for address in recipients:
        # Each person gets their own message, so nobody sees the other recipients.
        email = render(request.template, {**request.context.model_dump(), "name": "", "unsubscribe_url": unsubscribe})
        try:
            email_service.send(address, email, idempotency_key=f"sholit-{batch}-{address}", unsubscribe_url=unsubscribe,
                               tag=request.template)
            sent += 1
        except (email_service.EmailFailed, email_service.EmailNotConfigured):
            failed.append(address)
    return {"sent": sent, "failed": failed}
