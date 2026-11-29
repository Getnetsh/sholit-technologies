"""Account support for staff password accounts: full detail, forced sign-out, and emailed password resets.

Reset links carry a random single-use token (prefixed ``pr_``); only its SHA-256 digest is
stored, it expires after an hour, and requesting a new one cancels older ones.
"""

import secrets
from datetime import datetime, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import DateTime, ForeignKey, String, Uuid, delete, or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import email_service, email_templates, inquiries
from app.audit_models import AuditEvent
from app.local_auth import (
    MAX_PASSWORD, PRIVILEGED_ROLES, PasswordAccount, StaffLogin, StaffLoginSession, account_manager, audit, aware,
    hash_password, normalize_email, now, session_counts, token_digest, validate_password, view,
)

RESET_LIFETIME = timedelta(minutes=60)
RESET_PREFIX = "pr_"

public_router = APIRouter(prefix="/api/v1/auth", tags=["staff sign-in"])
router = APIRouter(prefix="/api/v1/admin/staff-logins", tags=["staff accounts"])


class StaffPasswordReset(inquiries.Base):
    __tablename__ = "staff_password_resets"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    account_id: Mapped[UUID] = mapped_column(Uuid, ForeignKey("staff_logins.id", ondelete="CASCADE"), index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class SessionInfo(BaseModel):
    started_at: datetime
    expires_at: datetime


class ActivityItem(BaseModel):
    at: datetime
    category: str
    action: str
    outcome: str
    by_this_user: bool


class AccountDetail(BaseModel):
    account: PasswordAccount
    sessions: list[SessionInfo]
    activity: list[ActivityItem]
    email_configured: bool


class ResetRequest(BaseModel):
    email: str = Field(max_length=254)


class ResetConfirm(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    password: str

    @field_validator("password")
    @classmethod
    def strong(cls, value: str) -> str:
        if len(value) > MAX_PASSWORD:
            raise ValueError("Password is too long.")
        return validate_password(value)


def load_manageable(session: Session, account_id: UUID, viewer: dict) -> StaffLogin:
    account = session.get(StaffLogin, account_id)
    if account is None:
        raise HTTPException(404, "Staff account not found.")
    if str(account_id) != viewer["id"] and account.role in PRIVILEGED_ROLES and viewer["role"] != "super_admin":
        raise HTTPException(403, "Only a super administrator can manage administrator accounts.")
    return account


def issue_reset(account: StaffLogin) -> None:
    """Create a reset link for an account and email it. Raises when email is not set up."""
    token = RESET_PREFIX + secrets.token_urlsafe(32)
    issued = now()
    with Session(inquiries.engine) as session, session.begin():
        session.execute(delete(StaffPasswordReset).where(
            or_(StaffPasswordReset.account_id == account.id, StaffPasswordReset.expires_at <= issued)))
        session.add(StaffPasswordReset(token_hash=token_digest(token), account_id=account.id, created_at=issued,
                                       expires_at=issued + RESET_LIFETIME))
    email = email_templates.render("password_reset", {
        "name": account.full_name or "", "url": f"{email_templates.SITE}/admin/set-password?token={token}",
        "minutes": int(RESET_LIFETIME.total_seconds() // 60)})
    email_service.send(account.email, email, idempotency_key=f"sholit-reset-{token_digest(token)}")


@router.get("/{account_id}/details", response_model=AccountDetail)
def details(account_id: UUID, response: Response, viewer: Annotated[dict, Depends(account_manager)]) -> AccountDetail:
    response.headers["Cache-Control"] = "no-store"
    try:
        with Session(inquiries.engine) as session:
            account = session.get(StaffLogin, account_id)
            if account is None:
                raise HTTPException(404, "Staff account not found.")
            sessions = session.scalars(select(StaffLoginSession).where(
                StaffLoginSession.account_id == account_id, StaffLoginSession.expires_at > now())
                .order_by(StaffLoginSession.created_at.desc())).all()
            events = session.scalars(select(AuditEvent).where(
                or_(AuditEvent.entity_id == account_id, AuditEvent.actor_id == account_id))
                .order_by(AuditEvent.created_at.desc()).limit(40)).all()
            return AccountDetail(
                account=view(account, viewer["id"], session_counts(session).get(account.id, 0)),
                sessions=[SessionInfo(started_at=aware(row.created_at), expires_at=aware(row.expires_at)) for row in sessions],
                activity=[ActivityItem(at=aware(event.created_at), category=event.category, action=event.action,
                                       outcome=event.outcome, by_this_user=event.actor_id == account_id) for event in events],
                email_configured=email_service.configured(),
            )
    except SQLAlchemyError:
        raise HTTPException(503, "Staff accounts are unavailable.") from None


@router.post("/{account_id}/sign-out", status_code=204)
def sign_out_everywhere(account_id: UUID, viewer: Annotated[dict, Depends(account_manager)]) -> Response:
    try:
        with Session(inquiries.engine) as session, session.begin():
            load_manageable(session, account_id, viewer)
            session.execute(delete(StaffLoginSession).where(StaffLoginSession.account_id == account_id))
    except SQLAlchemyError:
        raise HTTPException(503, "Staff accounts are unavailable.") from None
    audit("logout", account_id, viewer, category="security")
    return Response(status_code=204)


@router.post("/{account_id}/send-reset", status_code=204)
def send_reset(account_id: UUID, viewer: Annotated[dict, Depends(account_manager)]) -> Response:
    try:
        with Session(inquiries.engine) as session:
            account = load_manageable(session, account_id, viewer)
            if not account.active:
                raise HTTPException(409, "Reactivate this account before sending a reset link.")
            session.expunge(account)
    except SQLAlchemyError:
        raise HTTPException(503, "Staff accounts are unavailable.") from None
    try:
        issue_reset(account)
    except email_service.EmailNotConfigured:
        raise HTTPException(503, "Email is not set up yet, so a reset link can't be sent. Set a temporary password instead.") from None
    except email_service.EmailFailed as error:
        raise HTTPException(502, str(error)) from None
    audit("password_reset", account_id, viewer, category="security")
    return Response(status_code=204)


@public_router.post("/password-reset", status_code=202)
def request_reset(request: ResetRequest) -> Response:
    """Always answers the same way, so it never reveals which emails have accounts."""
    try:
        email = normalize_email(request.email)
        with Session(inquiries.engine) as session:
            account = session.scalar(select(StaffLogin).where(StaffLogin.email == email, StaffLogin.active.is_(True)))
            if account is not None:
                session.expunge(account)
        if account is not None:
            issue_reset(account)
            audit("password_reset", account.id, None, "success", "authentication")
    except (ValueError, SQLAlchemyError, email_service.EmailNotConfigured, email_service.EmailFailed):
        pass
    return Response(status_code=202)


@public_router.post("/password-reset/confirm", status_code=204)
def confirm_reset(request: ResetConfirm) -> Response:
    invalid = HTTPException(400, "This reset link is invalid or has expired. Request a new one.")
    if not request.token.startswith(RESET_PREFIX):
        raise invalid
    try:
        with Session(inquiries.engine) as session, session.begin():
            record = session.get(StaffPasswordReset, token_digest(request.token))
            if record is None or aware(record.expires_at) <= now():
                raise invalid
            account = session.get(StaffLogin, record.account_id)
            if account is None or not account.active:
                raise invalid
            account.password_hash = hash_password(request.password)
            account.must_change_password = False
            account.failed_attempts = 0
            account.locked_until = None
            session.execute(delete(StaffPasswordReset).where(StaffPasswordReset.account_id == account.id))
            session.execute(delete(StaffLoginSession).where(StaffLoginSession.account_id == account.id))
            account_id, address, name = account.id, account.email, account.full_name
    except SQLAlchemyError:
        raise HTTPException(503, "Password reset is unavailable right now.") from None
    audit("password_reset", account_id, None, "success", "authentication")
    email_service.send_quietly(address, email_templates.render("password_changed", {
        "name": name or "", "when": now().strftime("on %d %B %Y at %H:%M UTC")}))
    return Response(status_code=204)
