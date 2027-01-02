from datetime import date, datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from sqlalchemy import JSON, Boolean, Date, DateTime, Integer, String, Text, or_, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import inquiries
from app.admin import bearer, verified_role
from app.content_defaults import CARD_COLORS, CARD_ICONS, PROJECT_CATEGORIES, PROJECT_SECTIONS
from app.html_sanitizer import html_to_structured_text, looks_like_rich_html, sanitize_rich_html
from app.links import safe_link

router = APIRouter(prefix="/api/v1", tags=["content"])
Kind = Literal["projects", "insights", "careers"]
Slug = Annotated[str, Path(min_length=1, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")]
Page = Annotated[int, Query(ge=1, le=10000)]
PAGE_SIZE = 20
ADDIS_ABABA = timezone(timedelta(hours=3))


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
    job_location: Mapped[str | None] = mapped_column(String(120), nullable=True)
    job_location_am: Mapped[str | None] = mapped_column(String(120), nullable=True)
    employment_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    workplace_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    expires_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    # Card fields (used by project cards).
    card_label: Mapped[str | None] = mapped_column(String(80), nullable=True)
    card_label_am: Mapped[str | None] = mapped_column(String(80), nullable=True)
    section: Mapped[str | None] = mapped_column(String(20), nullable=True)
    categories: Mapped[list[str] | None] = mapped_column(JSON, nullable=True, default=list)
    technologies: Mapped[list[str] | None] = mapped_column(JSON, nullable=True, default=list)
    icon: Mapped[str | None] = mapped_column(String(24), nullable=True)
    card_color: Mapped[str | None] = mapped_column(String(12), nullable=True)
    card_background: Mapped[str | None] = mapped_column(String(7), nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    link_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    link_label: Mapped[str | None] = mapped_column(String(80), nullable=True)
    link_label_am: Mapped[str | None] = mapped_column(String(80), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0")


class EntryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: inquiries.ShortText
    summary: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50000)]
    title_am: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)] = None
    summary_am: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)] = None
    body_am: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=50000)] = None
    published: bool = False
    job_location: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)] = None
    job_location_am: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)] = None
    employment_type: Literal["full_time", "part_time", "contract", "internship"] | None = None
    workplace_type: Literal["on_site", "hybrid", "remote"] | None = None
    expires_on: date | None = None
    card_label: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] = None
    card_label_am: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] = None
    section: str | None = None
    categories: list[str] = Field(default_factory=list)
    technologies: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]] = Field(default_factory=list)
    icon: str | None = None
    card_color: str | None = None
    card_background: Annotated[str | None, StringConstraints(strip_whitespace=True, pattern=r"^#[0-9a-fA-F]{6}$")] = None
    image_url: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=2, max_length=500)] = None
    link_url: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=2, max_length=500)] = None
    link_label: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] = None
    link_label_am: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] = None
    sort_order: int = Field(default=0, ge=0, le=100000)

    @field_validator("categories", "technologies", mode="before")
    @classmethod
    def empty_list(cls, value):
        return value or []

    @field_validator("categories")
    @classmethod
    def known_categories(cls, value: list[str]) -> list[str]:
        unknown = set(value) - PROJECT_CATEGORIES
        if unknown:
            raise ValueError(f"Unknown project categories: {', '.join(sorted(unknown))}")
        return list(dict.fromkeys(value))

    @field_validator("technologies")
    @classmethod
    def limit_technologies(cls, value: list[str]) -> list[str]:
        if len(value) > 12:
            raise ValueError("At most 12 technologies are allowed.")
        return value

    @field_validator("section")
    @classmethod
    def known_section(cls, value: str | None) -> str | None:
        if value is not None and value not in PROJECT_SECTIONS:
            raise ValueError("Section must be case_study or concept.")
        return value

    @field_validator("icon")
    @classmethod
    def known_icon(cls, value: str | None) -> str | None:
        if value is not None and value not in CARD_ICONS:
            raise ValueError("Choose one of the listed icons.")
        return value

    @field_validator("card_color")
    @classmethod
    def known_color(cls, value: str | None) -> str | None:
        if value is not None and value not in CARD_COLORS:
            raise ValueError("Choose one of the listed colour styles.")
        return value

    @field_validator("image_url", "link_url")
    @classmethod
    def safe_url(cls, value: str | None) -> str | None:
        if value is not None and not safe_link(value):
            raise ValueError("Use a path on this site (such as /services/custom-software) or a full https:// address.")
        return value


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


def is_expired(entry: Entry, today: date | None = None) -> bool:
    return entry.expires_on is not None and entry.expires_on < (today or datetime.now(ADDIS_ABABA).date())


def listing(kind: Kind, page: int, public: bool, search: str = "", page_size: int = PAGE_SIZE) -> EntryPage:
    query = select(Entry).where(Entry.kind == kind)
    if public:
        query = query.where(Entry.published.is_(True))
        if kind == "careers":
            query = query.where(or_(Entry.expires_on.is_(None), Entry.expires_on >= datetime.now(ADDIS_ABABA).date()))
    if search:
        matches = (
            Entry.title.icontains(search, autoescape=True)
            | Entry.summary.icontains(search, autoescape=True)
            | Entry.title_am.icontains(search, autoescape=True)
            | Entry.summary_am.icontains(search, autoescape=True)
        )
        if kind == "careers":
            matches = (
                matches
                | Entry.job_location.icontains(search, autoescape=True)
                | Entry.job_location_am.icontains(search, autoescape=True)
            )
        query = query.where(matches)
    # Projects follow the admin-chosen order; other sections show the newest first.
    order = (Entry.sort_order, Entry.updated_at.desc(), Entry.slug) if kind == "projects" else (Entry.updated_at.desc(), Entry.slug)
    query = query.order_by(*order).offset((page - 1) * page_size).limit(page_size + 1)
    try:
        with Session(inquiries.engine) as session:
            rows = session.scalars(query).all()
            return EntryPage(items=[view(row) for row in rows[:page_size]], has_next_page=len(rows) > page_size)
    except SQLAlchemyError:
        raise HTTPException(503, "Content storage is unavailable.") from None


@router.get("/content/{kind}")
def public_entries(
    kind: Kind, page: Page = 1, q: Annotated[str, Query(max_length=100)] = "",
    page_size: Annotated[int, Query(ge=1, le=100)] = PAGE_SIZE,
) -> EntryPage:
    return listing(kind, page, True, q.strip(), page_size)


@router.get("/content/{kind}/{slug}")
def public_entry(kind: Kind, slug: Slug) -> EntryView:
    try:
        with Session(inquiries.engine) as session:
            row = session.get(Entry, (kind, slug))
            if row is None or not row.published or (kind == "careers" and is_expired(row)):
                raise HTTPException(404, "Content not found.")
            return view(row)
    except SQLAlchemyError:
        raise HTTPException(503, "Content storage is unavailable.") from None


@router.get("/admin/content/{kind}", dependencies=[Depends(content_access)])
def staff_entries(kind: Kind, response: Response, page: Page = 1, page_size: Annotated[int, Query(ge=1, le=100)] = PAGE_SIZE) -> EntryPage:
    response.headers["Cache-Control"] = "no-store"
    return listing(kind, page, False, page_size=page_size)


@router.put("/admin/content/{kind}/{slug}", dependencies=[Depends(content_access)])
def save_entry(kind: Kind, slug: Slug, data: EntryInput) -> EntryView:
    fields = data.model_dump()
    if kind == "careers":
        if looks_like_rich_html(fields["body"]):
            cleaned_body = sanitize_rich_html(fields["body"])
            if not html_to_structured_text(cleaned_body).strip():
                raise HTTPException(422, "Job description must include visible text.")
            fields["body"] = cleaned_body
        if fields.get("body_am") and looks_like_rich_html(fields["body_am"]):
            cleaned_am = sanitize_rich_html(fields["body_am"])
            fields["body_am"] = cleaned_am if html_to_structured_text(cleaned_am).strip() else None
    if kind != "careers":
        for field in ("job_location", "job_location_am", "employment_type", "workplace_type", "expires_on"):
            fields[field] = None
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
