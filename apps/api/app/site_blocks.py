"""Editable site text.

The website ships default English and Amharic text for every block. Staff overrides
are stored here: an override can change either language or hide the block. Deleting
an override restores the shipped default.
"""

import re
from datetime import datetime, timezone
from types import SimpleNamespace
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Path, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import inquiries
from app.admin import bearer, verified_user
from app.audit_service import record_event

router = APIRouter(prefix="/api/v1", tags=["site content"])
EDITOR_ROLES = frozenset({"super_admin", "admin", "content_editor"})
KEY_PATTERN = r"^[a-z0-9]+(?:[._-][a-z0-9]+){0,9}$"
BlockKey = Annotated[str, Path(min_length=1, max_length=120, pattern=KEY_PATTERN)]


class SiteBlock(inquiries.Base):
    __tablename__ = "site_blocks"

    key: Mapped[str] = mapped_column(String(120), primary_key=True)
    text_en: Mapped[str | None] = mapped_column(Text)
    text_am: Mapped[str | None] = mapped_column(Text)
    hidden: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class SiteBlockView(BaseModel):
    key: str
    text_en: str | None
    text_am: str | None
    hidden: bool
    updated_at: datetime | None = None


class SiteBlockPage(BaseModel):
    items: list[SiteBlockView]


class SiteBlockChange(BaseModel):
    text_en: str | None = Field(default=None, max_length=4000)
    text_am: str | None = Field(default=None, max_length=4000)
    hidden: bool = False


def site_editor(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> dict:
    user = verified_user(credentials)
    metadata = user.get("app_metadata")
    role = metadata.get("sholit_role") if isinstance(metadata, dict) else None
    if role not in EDITOR_ROLES:
        raise HTTPException(403, "Your role does not allow editing site content.")
    return {"id": user["id"], "role": role}


def view(block: SiteBlock) -> SiteBlockView:
    return SiteBlockView(key=block.key, text_en=block.text_en, text_am=block.text_am, hidden=block.hidden, updated_at=block.updated_at)


def clean(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.replace("\r\n", "\n").strip()
    return value or None


def audit(session: Session, action: str, editor: dict) -> None:
    record_event(
        session,
        category="content",
        action=action,
        entity_type="content_entry",
        principal=SimpleNamespace(role=editor["role"], user_id=UUID(editor["id"])),
    )


@router.get("/site-blocks", response_model=SiteBlockPage)
def list_site_blocks(response: Response) -> SiteBlockPage:
    response.headers["Cache-Control"] = "public, max-age=30"
    with Session(inquiries.engine) as session:
        blocks = session.scalars(select(SiteBlock).order_by(SiteBlock.key)).all()
        return SiteBlockPage(items=[view(block) for block in blocks])


@router.put("/admin/site-blocks/{key}", response_model=SiteBlockView)
def save_site_block(key: BlockKey, change: SiteBlockChange, editor: Annotated[dict, Depends(site_editor)]) -> SiteBlockView:
    if re.fullmatch(KEY_PATTERN, key) is None:
        raise HTTPException(422, "Invalid block key.")
    with Session(inquiries.engine) as session, session.begin():
        block = session.get(SiteBlock, key) or SiteBlock(key=key)
        block.text_en = clean(change.text_en)
        block.text_am = clean(change.text_am)
        block.hidden = change.hidden
        block.updated_at = datetime.now(timezone.utc)
        session.add(block)
        audit(session, "updated", editor)
        session.flush()
        return view(block)


@router.delete("/admin/site-blocks/{key}", status_code=204)
def reset_site_block(key: BlockKey, editor: Annotated[dict, Depends(site_editor)]) -> Response:
    with Session(inquiries.engine) as session, session.begin():
        block = session.get(SiteBlock, key)
        if block is not None:
            session.delete(block)
            audit(session, "deleted", editor)
    return Response(status_code=204)
