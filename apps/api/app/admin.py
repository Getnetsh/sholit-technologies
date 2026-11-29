import os
import re
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import inquiries
from app.audit_security import audit_authentication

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


class InquiryPage(BaseModel):
    items: list[InquiryRecord]
    has_next_page: bool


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
            return InquiryPage(
                items=[InquiryRecord.model_validate(record, from_attributes=True) for record in records[:page_size]],
                has_next_page=len(records) > page_size,
            )
    except SQLAlchemyError:
        raise HTTPException(503, "Inquiry storage is currently unavailable.") from None
