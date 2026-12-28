import os
import re
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import email_service, inquiries, resend_inbound
from app.audit_security import audit_authentication
from app.email_templates import inquiry_reply

router = APIRouter(prefix="/api/v1/admin", tags=["administration"])
bearer = HTTPBearer(auto_error=False)
INQUIRY_ROLES = {"super_admin", "admin", "support_manager"}


def require_inquiry_access(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> None:
    if verified_role(credentials) not in INQUIRY_ROLES:
        raise HTTPException(403, "Your role does not allow inquiry access.")


@audit_authentication
def verified_user(
    credentials: HTTPAuthorizationCredentials | None,
    allow_temporary: bool = False,
) -> dict:
    if credentials is None:
        raise HTTPException(401, "Sign-in required.", headers={"WWW-Authenticate": "Bearer"})
    token = credentials.credentials

    if (
        credentials.scheme.lower() != "bearer"
        or not 1 <= len(token) <= 4096
        or re.fullmatch(r"[A-Za-z0-9._-]+", token) is None
    ):
        raise HTTPException(
            401,
            "Invalid session.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    from app.local_auth import TOKEN_PREFIX, local_user  # Lazy: local_auth imports this module.

    if token.startswith(TOKEN_PREFIX):
        user = local_user(token)
        # A temporary password only unlocks changing it; everything else waits until then.
        if user.get("must_change_password") and not allow_temporary:
            raise HTTPException(403, "Change your temporary password before continuing.")
        return user

    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
    if not url.startswith("https://") or not key:
        raise HTTPException(503, "Administration sign-in is unavailable.")

    try:
        response = httpx.get(
            f"{url}/auth/v1/user",
            headers={"Authorization": f"Bearer {credentials.credentials}", "apikey": key},
            timeout=5,
        )
        if response.status_code in {401, 403}:
            raise HTTPException(401, "Your session expired.", headers={"WWW-Authenticate": "Bearer"})
        response.raise_for_status()
        user = response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, "Administration sign-in is unavailable.") from None

    if not isinstance(user, dict):
        raise HTTPException(
            503,
            "Administration sign-in is unavailable.",
        )

    try:
        identity = user.get("id")

        if not isinstance(identity, str):
            raise ValueError("Invalid identity")

        UUID(identity)

    except ValueError:
        raise HTTPException(
            503,
            "Staff identity could not be verified.",
        ) from None

    return user


def verified_role(
    credentials: HTTPAuthorizationCredentials | None,
) -> str:
    user = verified_user(credentials)

    metadata = user.get("app_metadata")
    role = metadata.get("sholit_role") if isinstance(metadata, dict) else None
    return role if isinstance(role, str) else ""


class InquiryRecord(BaseModel):
    id: UUID
    kind: str
    details: dict
    created_at: datetime
    reply_count: int = 0
    latest_reply_at: datetime | None = None


class InquiryPage(BaseModel):
    items: list[InquiryRecord]
    has_next_page: bool


class InquiryReplyRecord(BaseModel):
    id: UUID
    from_address: str
    subject: str
    body: str
    received_at: datetime


class InquiryReplyPage(BaseModel):
    items: list[InquiryReplyRecord]
    total: int


class InquiryReply(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subject: Annotated[str, StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=150,
        pattern=r"^[^\r\n]+$",
    )]
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]


@router.get("/inquiries", dependencies=[Depends(require_inquiry_access)])
def list_inquiries(
    response: Response,
    kind: Literal["contact", "project"] | None = None,
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
) -> InquiryPage:
    response.headers["Cache-Control"] = "no-store"
    page_size = 25
    query = select(inquiries.Submission).where(inquiries.Submission.kind.in_(("contact", "project")))
    if kind is not None:
        query = query.where(inquiries.Submission.kind == kind)
    query = query.order_by(
        inquiries.Submission.created_at.desc(), inquiries.Submission.id.desc()
    ).offset((page - 1) * page_size).limit(page_size + 1)
    try:
        with Session(inquiries.engine) as session:
            records = session.scalars(query).all()
            reply_stats = {}
            if records:
                reply_stats = {
                    inquiry_id: (count, latest_reply_at)
                    for inquiry_id, count, latest_reply_at in session.execute(
                        select(
                            inquiries.InquiryResponse.inquiry_id,
                            func.count(inquiries.InquiryResponse.id),
                            func.max(inquiries.InquiryResponse.received_at),
                        )
                        .where(
                            inquiries.InquiryResponse.inquiry_id.in_(
                                [record.id for record in records[:page_size]]
                            )
                        )
                        .group_by(inquiries.InquiryResponse.inquiry_id)
                    )
                }
            return InquiryPage(
                items=[
                    InquiryRecord(
                        id=record.id,
                        kind=record.kind,
                        details=record.details,
                        created_at=record.created_at,
                        reply_count=reply_stats.get(record.id, (0, None))[0],
                        latest_reply_at=reply_stats.get(record.id, (0, None))[1],
                    )
                    for record in records[:page_size]
                ],
                has_next_page=len(records) > page_size,
            )
    except SQLAlchemyError:
        raise HTTPException(503, "Inquiry storage is currently unavailable.") from None


@router.get("/inquiries/{reference}/replies", dependencies=[Depends(require_inquiry_access)])
def list_inquiry_replies(reference: UUID, response: Response) -> InquiryReplyPage:
    response.headers["Cache-Control"] = "no-store"
    try:
        with Session(inquiries.engine) as session:
            inquiry = session.get(inquiries.Submission, reference)
            if inquiry is None or inquiry.kind not in {"contact", "project"}:
                raise HTTPException(404, "This inquiry could not be found.")
            query = (
                select(inquiries.InquiryResponse)
                .where(inquiries.InquiryResponse.inquiry_id == reference)
                .order_by(inquiries.InquiryResponse.received_at.desc(), inquiries.InquiryResponse.id.desc())
            )
            total = session.scalar(
                select(func.count()).select_from(inquiries.InquiryResponse)
                .where(inquiries.InquiryResponse.inquiry_id == reference)
            ) or 0
            items = list(session.scalars(query.limit(100)).all())
            items.reverse()
            return InquiryReplyPage(
                items=[InquiryReplyRecord.model_validate(item, from_attributes=True) for item in items],
                total=total,
            )
    except SQLAlchemyError:
        raise HTTPException(503, "Inquiry storage is currently unavailable.") from None


@router.post("/inquiries/{reference}/reply", dependencies=[Depends(require_inquiry_access)])
def reply_to_inquiry(reference: UUID, reply: InquiryReply) -> dict[str, str | bool]:
    if not email_service.configured():
        raise HTTPException(503, email_service.NOT_CONFIGURED)

    try:
        with Session(inquiries.engine) as session:
            record = session.get(inquiries.Submission, reference)
            if record is None or record.kind not in {"contact", "project"}:
                raise HTTPException(404, "This inquiry could not be found.")
            details = record.details if isinstance(record.details, dict) else {}
            recipient = details.get("email")
            name = details.get("name") if isinstance(details.get("name"), str) else ""
    except SQLAlchemyError:
        raise HTTPException(503, "Inquiry storage is currently unavailable.") from None

    if not isinstance(recipient, str) or re.fullmatch(
        r"[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+", recipient
    ) is None:
        raise HTTPException(422, "This inquiry does not contain a valid reply email address.")

    email = inquiry_reply(
        subject=reply.subject,
        message=reply.message,
        name=name,
        reference=str(reference),
    )
    try:
        reply_to = (
            resend_inbound.reply_to_address(reference)
            if resend_inbound.reply_tracking_configured()
            else None
        )
        email_service.send(
            recipient,
            email,
            from_address_override="Sholit Technologies <info@sholit.com>",
            tag="inquiry-reply",
            **({"reply_to_override": reply_to} if reply_to else {}),
        )
    except email_service.EmailNotConfigured as error:
        raise HTTPException(503, str(error)) from None
    except email_service.EmailFailed as error:
        raise HTTPException(502, str(error)) from None
    return {
        "sent_to": recipient,
        "from": "Sholit Technologies <info@sholit.com>",
        "reply_tracking": bool(reply_to),
    }
