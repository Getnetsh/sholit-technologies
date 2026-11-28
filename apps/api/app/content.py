from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import Boolean, DateTime, String, Text, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import inquiries
from app.admin import bearer, verified_role

router = APIRouter(prefix="/api/v1", tags=["content"])
Kind = Literal["projects", "insights", "careers"]
Slug = Annotated[str, Path(min_length=1, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")]
Page = Annotated[int, Query(ge=1, le=10000)]
PAGE_SIZE = 20


class Entry(inquiries.Base):
    __tablename__ = "content_entries"

    kind: Mapped[str] = mapped_column(String(20), primary_key=True)
    slug: Mapped[str] = mapped_column(String(100), primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    summary: Mapped[str] = mapped_column(String(500))
    body: Mapped[str] = mapped_column(Text)
    title_am: Mapped[str | None] = mapped_column(String(160), nullable=True)
    summary_am: Mapped[str | None] = mapped_column(String(500), nullable=True)
    body_am: Mapped[str | None] = mapped_column(Text, nullable=True)
    published: Mapped[bool] = mapped_column(Boolean)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class EntryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: inquiries.ShortText
    summary: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20000)]
    title_am: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)] = None
    summary_am: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)] = None
    body_am: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=20000)] = None
    published: bool = False


class EntryView(EntryInput):
    slug: str
    kind: Kind
    updated_at: datetime


class EntryPage(BaseModel):
    items: list[EntryView]
    has_next_page: bool


def content_access(kind: Kind, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    role = verified_role(credentials)
    if role in {"super_admin", "admin"}:
        return
    if role == ("hr_manager" if kind == "careers" else "content_editor"):
        return
    raise HTTPException(403, "Your role does not allow managing this content.")


def view(row: Entry) -> EntryView:
    return EntryView.model_validate(row, from_attributes=True)


def listing(kind: Kind, page: int, public: bool, search: str = "") -> EntryPage:
    query = select(Entry).where(Entry.kind == kind)
    if public:
        query = query.where(Entry.published.is_(True))
    if search:
        query = query.where(
            Entry.title.icontains(search, autoescape=True)
            | Entry.summary.icontains(search, autoescape=True)
            | Entry.title_am.icontains(search, autoescape=True)
            | Entry.summary_am.icontains(search, autoescape=True)
        )
    query = query.order_by(Entry.updated_at.desc(), Entry.slug).offset((page - 1) * PAGE_SIZE).limit(PAGE_SIZE + 1)
    try:
        with Session(inquiries.engine) as session:
            rows = session.scalars(query).all()
            return EntryPage(items=[view(row) for row in rows[:PAGE_SIZE]], has_next_page=len(rows) > PAGE_SIZE)
    except SQLAlchemyError:
        raise HTTPException(503, "Content storage is unavailable.") from None


@router.get("/content/{kind}")
def public_entries(kind: Kind, page: Page = 1, q: Annotated[str, Query(max_length=100)] = "") -> EntryPage:
    return listing(kind, page, True, q.strip())


@router.get("/content/{kind}/{slug}")
def public_entry(kind: Kind, slug: Slug) -> EntryView:
    try:
        with Session(inquiries.engine) as session:
            row = session.get(Entry, (kind, slug))
            if row is None or not row.published:
                raise HTTPException(404, "Content not found.")
            return view(row)
    except SQLAlchemyError:
        raise HTTPException(503, "Content storage is unavailable.") from None


@router.get("/admin/content/{kind}", dependencies=[Depends(content_access)])
def staff_entries(kind: Kind, response: Response, page: Page = 1) -> EntryPage:
    response.headers["Cache-Control"] = "no-store"
    return listing(kind, page, False)


@router.put("/admin/content/{kind}/{slug}", dependencies=[Depends(content_access)])
def save_entry(kind: Kind, slug: Slug, data: EntryInput) -> EntryView:
    fields = data.model_dump()
    try:
        with Session(inquiries.engine) as session, session.begin():
            row = session.get(Entry, (kind, slug))
            if row is None:
                row = Entry(kind=kind, slug=slug)
                session.add(row)
            for field, value in fields.items():
                setattr(row, field, value)
            row.updated_at = datetime.now(timezone.utc)
            session.flush()
            return view(row)
    except IntegrityError:
        raise HTTPException(409, "The entry changed during this request. Reload and try again.") from None
    except SQLAlchemyError:
        raise HTTPException(503, "Content storage is unavailable.") from None


@router.delete("/admin/content/{kind}/{slug}", status_code=204, dependencies=[Depends(content_access)])
def delete_entry(kind: Kind, slug: Slug) -> Response:
    try:
        with Session(inquiries.engine) as session, session.begin():
            row = session.get(Entry, (kind, slug))
            if row is not None:
                session.delete(row)
    except SQLAlchemyError:
        raise HTTPException(503, "Content storage is unavailable.") from None
    return Response(status_code=204)
