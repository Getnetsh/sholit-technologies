"""Admin-managed external AI API endpoints for pluggable scoring and ranking."""

import ipaddress
from datetime import UTC, datetime
from types import SimpleNamespace
from typing import Annotated, Literal
from urllib.parse import urlparse
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
)
from sqlalchemy import Boolean, DateTime, Integer, String, Text, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import inquiries
from app.admin import bearer, verified_user
from app.audit_service import record_event

router = APIRouter(prefix="/api/v1/admin/settings/ai-endpoints", tags=["AI settings"])

AI_SETTINGS_ROLES = frozenset({"super_admin", "admin"})
ProviderType = Literal["chat_completions", "responses_api", "custom_webhook"]
EndpointPurpose = Literal["applicant_matching", "general"]


def _ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


UtcDateTime = Annotated[datetime, AfterValidator(_ensure_utc)]


class AIEndpoint(inquiries.Base):
    __tablename__ = "ai_endpoints"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    endpoint_url: Mapped[str] = mapped_column(String(500), nullable=False)
    provider_type: Mapped[str] = mapped_column(String(40), nullable=False, default="chat_completions")
    model_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    api_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    purpose: Mapped[str] = mapped_column(String(40), nullable=False, default="applicant_matching")
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    timeout_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=15)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


def validate_endpoint_url(value: str) -> str:
    cleaned = value.strip()
    if not cleaned or len(cleaned) > 500 or any(ch.isspace() for ch in cleaned):
        raise ValueError("Enter a valid HTTPS API endpoint URL.")
    parsed = urlparse(cleaned)
    if parsed.scheme != "https" or not parsed.hostname:
        raise ValueError("External AI endpoints must use an https:// URL with a valid host.")
    if parsed.username or parsed.password:
        raise ValueError("Do not embed credentials inside the endpoint URL.")
    host = parsed.hostname.lower().strip(".")
    if host in {"localhost", "localhost.localdomain"} or host.endswith(".local"):
        raise ValueError("Loopback and local hostnames are not permitted for external AI endpoints.")
    try:
        ip = ipaddress.ip_address(host)
        if (
            ip.is_loopback
            or ip.is_link_local
            or ip.is_unspecified
            or ip.is_multicast
            or ip.is_reserved
        ):
            raise ValueError("Private loopback or link-local IP addresses are not permitted.")
    except ValueError as err:
        # Non-IP hostnames raise ValueError from ipaddress.ip_address; re-raise our validation errors.
        if "not permitted" in str(err):
            raise
    return cleaned


def mask_api_key(key: str | None) -> str | None:
    if not key:
        return None
    if len(key) >= 8:
        return f"••••{key[-4:]}"
    return "••••"


class AIEndpointCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    endpoint_url: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=500)]
    provider_type: ProviderType = "chat_completions"
    model_name: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=120)] = None
    api_key: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=2000)] = None
    purpose: EndpointPurpose = "applicant_matching"
    enabled: bool = True
    is_default: bool = False
    timeout_seconds: int = Field(default=15, ge=3, le=60)
    notes: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None

    @field_validator("endpoint_url")
    @classmethod
    def check_url(cls, value: str) -> str:
        return validate_endpoint_url(value)

    @field_validator("model_name", "api_key", "notes")
    @classmethod
    def empty_to_none(cls, value: str | None) -> str | None:
        return value or None


class AIEndpointUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)] = None
    endpoint_url: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=10, max_length=500)] = None
    provider_type: ProviderType | None = None
    model_name: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=120)] = None
    api_key: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=2000)] = None
    clear_api_key: bool = False
    purpose: EndpointPurpose | None = None
    enabled: bool | None = None
    is_default: bool | None = None
    timeout_seconds: int | None = Field(default=None, ge=3, le=60)
    notes: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None

    @field_validator("endpoint_url")
    @classmethod
    def check_url(cls, value: str | None) -> str | None:
        return validate_endpoint_url(value) if value is not None else None


class AIEndpointView(BaseModel):
    id: UUID
    name: str
    endpoint_url: str
    provider_type: ProviderType
    model_name: str | None
    has_api_key: bool
    api_key_hint: str | None
    purpose: EndpointPurpose
    enabled: bool
    is_default: bool
    timeout_seconds: int
    notes: str | None
    created_at: UtcDateTime
    updated_at: UtcDateTime


class AIEndpointList(BaseModel):
    items: list[AIEndpointView]


def _to_view(row: AIEndpoint) -> AIEndpointView:
    return AIEndpointView(
        id=row.id,
        name=row.name,
        endpoint_url=row.endpoint_url,
        provider_type=row.provider_type,  # type: ignore[arg-type]
        model_name=row.model_name,
        has_api_key=bool(row.api_key),
        api_key_hint=mask_api_key(row.api_key),
        purpose=row.purpose,  # type: ignore[arg-type]
        enabled=row.enabled,
        is_default=row.is_default,
        timeout_seconds=row.timeout_seconds,
        notes=row.notes,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def require_ai_settings_admin(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> dict:
    user = verified_user(credentials)
    metadata = user.get("app_metadata")
    role = metadata.get("sholit_role") if isinstance(metadata, dict) else None
    if role not in AI_SETTINGS_ROLES:
        raise HTTPException(403, "Only administrators can manage external AI endpoints.")
    return {"id": str(user["id"]), "role": role}


def _audit(session: Session, action: str, endpoint_id: UUID, actor: dict) -> None:
    record_event(
        session,
        category="administration",
        action=action,
        entity_type="system",
        entity_id=endpoint_id,
        principal=SimpleNamespace(role=actor["role"], user_id=UUID(actor["id"])),
    )


def get_active_matching_endpoint(session: Session) -> AIEndpoint | None:
    """Return the active external AI endpoint configured for applicant matching, if any."""
    rows = session.scalars(
        select(AIEndpoint)
        .where(
            AIEndpoint.enabled.is_(True),
            AIEndpoint.purpose.in_(("applicant_matching", "general")),
        )
        .order_by(
            AIEndpoint.is_default.desc(),
            AIEndpoint.updated_at.desc(),
        )
    ).all()
    if not rows:
        return None
    # Prefer applicant_matching default, then applicant_matching enabled, then general default/enabled.
    rows.sort(
        key=lambda row: (
            0 if row.purpose == "applicant_matching" else 1,
            0 if row.is_default else 1,
        )
    )
    return rows[0]


@router.get("", response_model=AIEndpointList)
def list_ai_endpoints(
    response: Response,
    _actor: Annotated[dict, Depends(require_ai_settings_admin)],
) -> AIEndpointList:
    response.headers["Cache-Control"] = "no-store"
    try:
        with Session(inquiries.engine) as session:
            rows = session.scalars(
                select(AIEndpoint).order_by(
                    AIEndpoint.is_default.desc(),
                    AIEndpoint.enabled.desc(),
                    AIEndpoint.created_at.desc(),
                )
            ).all()
            return AIEndpointList(items=[_to_view(row) for row in rows])
    except SQLAlchemyError:
        raise HTTPException(503, "AI settings storage is currently unavailable.") from None


@router.post("", response_model=AIEndpointView, status_code=201)
def create_ai_endpoint(
    payload: AIEndpointCreate,
    response: Response,
    actor: Annotated[dict, Depends(require_ai_settings_admin)],
) -> AIEndpointView:
    response.headers["Cache-Control"] = "no-store"
    now = datetime.now(UTC)
    is_default = payload.is_default and payload.enabled
    try:
        with Session(inquiries.engine) as session, session.begin():
            if is_default:
                session.execute(
                    update(AIEndpoint)
                    .where(AIEndpoint.purpose == payload.purpose)
                    .values(is_default=False)
                )
            row = AIEndpoint(
                id=uuid4(),
                name=payload.name,
                endpoint_url=payload.endpoint_url,
                provider_type=payload.provider_type,
                model_name=payload.model_name,
                api_key=payload.api_key,
                purpose=payload.purpose,
                enabled=payload.enabled,
                is_default=is_default,
                timeout_seconds=payload.timeout_seconds,
                notes=payload.notes,
                created_at=now,
                updated_at=now,
            )
            session.add(row)
            session.flush()
            _audit(session, "created", row.id, actor)
            return _to_view(row)
    except SQLAlchemyError:
        raise HTTPException(503, "AI settings storage is currently unavailable.") from None


@router.patch("/{endpoint_id}", response_model=AIEndpointView)
def update_ai_endpoint(
    endpoint_id: UUID,
    payload: AIEndpointUpdate,
    response: Response,
    actor: Annotated[dict, Depends(require_ai_settings_admin)],
) -> AIEndpointView:
    response.headers["Cache-Control"] = "no-store"
    changes = payload.model_dump(exclude_unset=True)
    try:
        with Session(inquiries.engine) as session, session.begin():
            row = session.get(AIEndpoint, endpoint_id)
            if row is None:
                raise HTTPException(404, "AI endpoint not found.")

            for field in ("name", "endpoint_url", "provider_type", "purpose", "timeout_seconds"):
                if field in changes and changes[field] is not None:
                    setattr(row, field, changes[field])

            for nullable_field in ("model_name", "notes"):
                if nullable_field in changes:
                    value = changes[nullable_field]
                    setattr(row, nullable_field, value or None)

            if payload.clear_api_key:
                row.api_key = None
            elif changes.get("api_key"):
                row.api_key = changes["api_key"]

            if "enabled" in changes and changes["enabled"] is not None:
                row.enabled = changes["enabled"]
                if not row.enabled:
                    row.is_default = False

            if "is_default" in changes and changes["is_default"] is not None:
                if changes["is_default"] and row.enabled:
                    session.execute(
                        update(AIEndpoint)
                        .where(AIEndpoint.purpose == row.purpose, AIEndpoint.id != row.id)
                        .values(is_default=False)
                    )
                    row.is_default = True
                elif not changes["is_default"]:
                    row.is_default = False

            row.updated_at = datetime.now(UTC)
            session.flush()
            _audit(session, "updated", row.id, actor)
            return _to_view(row)
    except SQLAlchemyError:
        raise HTTPException(503, "AI settings storage is currently unavailable.") from None


@router.delete("/{endpoint_id}", status_code=204)
def delete_ai_endpoint(
    endpoint_id: UUID,
    actor: Annotated[dict, Depends(require_ai_settings_admin)],
) -> Response:
    try:
        with Session(inquiries.engine) as session, session.begin():
            row = session.get(AIEndpoint, endpoint_id)
            if row is None:
                raise HTTPException(404, "AI endpoint not found.")
            session.delete(row)
            _audit(session, "deleted", endpoint_id, actor)
    except SQLAlchemyError:
        raise HTTPException(503, "AI settings storage is currently unavailable.") from None
    return Response(status_code=204)
