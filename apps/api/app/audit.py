"""Administrator-only enterprise audit history API."""

from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
)

from pydantic import BaseModel, ConfigDict, AwareDatetime

from sqlalchemy import select, func
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import inquiries

from app.audit_models import (
    AuditEvent,
    AUDIT_ACTIONS,
    AUDIT_ENTITY_TYPES,
    AUDIT_ROLES,
)

from app.audit_service import record_event

from app.pm_security import (
    PMPrincipal,
    require_pm_admin,
)


router = APIRouter(
    prefix="/api/v1/admin/audit",
    tags=["enterprise audit history"],
)

Administrator = Annotated[
    PMPrincipal,
    Depends(require_pm_admin),
]

Category = Literal[
    "authentication",
    "administration",
    "crm",
    "projects",
    "ai",
    "content",
    "careers",
    "security",
]

Outcome = Literal[
    "success",
    "failure",
    "denied",
]


class AuditRecord(BaseModel):

    model_config = ConfigDict(
        from_attributes=True
    )

    id: UUID
    actor_id: UUID | None
    actor_role: str
    category: Category
    action: str
    entity_type: str
    entity_id: UUID | None
    outcome: Outcome
    request_id: UUID
    created_at: datetime


class AuditPage(BaseModel):

    items: list[AuditRecord]
    page: int
    page_size: int
    total: int
    has_next_page: bool


def normalize_record(event):

    record = AuditRecord.model_validate(event)

    # SQLite stores timezone-aware values without offsets.

    if record.created_at.tzinfo is None:

        record.created_at = record.created_at.replace(
            tzinfo=timezone.utc
        )

    else:

        record.created_at = record.created_at.astimezone(
            timezone.utc
        )

    return record


def audit_storage_error():

    return HTTPException(
        503,
        "Audit history is temporarily unavailable.",
    )


@router.get(
    "/events",
    response_model=AuditPage,
)
def list_audit_events(
    response: Response,
    principal: Administrator,
    category: Category | None = None,
    outcome: Outcome | None = None,
    action: Annotated[
        str | None,
        Query(max_length=40)
    ] = None,
    entity_type: Annotated[
        str | None,
        Query(max_length=40)
    ] = None,
    actor_role: Annotated[
        str | None,
        Query(max_length=32)
    ] = None,
    actor_id: UUID | None = None,
    entity_id: UUID | None = None,
    request_id: UUID | None = None,
    start: AwareDatetime | None = None,
    end: AwareDatetime | None = None,
    page: Annotated[
        int, Query(ge=1, le=10000)
    ] = 1,
    page_size: Annotated[
        int, Query(ge=1, le=100)
    ] = 25,
):

    response.headers["Cache-Control"] = "no-store"

    if action is not None and action not in AUDIT_ACTIONS:

        raise HTTPException(422, "Invalid audit action.")

    if (
        entity_type is not None
        and entity_type not in AUDIT_ENTITY_TYPES
    ):

        raise HTTPException(422, "Invalid entity type.")

    if (
        actor_role is not None
        and actor_role not in AUDIT_ROLES
    ):

        raise HTTPException(422, "Invalid actor role.")

    if start is not None and end is not None and start >= end:

        raise HTTPException(
            422,
            "Start must precede end.",
        )

    filters = []

    for field, value in (
        (AuditEvent.category, category),
        (AuditEvent.outcome, outcome),
        (AuditEvent.action, action),
        (AuditEvent.entity_type, entity_type),
        (AuditEvent.actor_role, actor_role),
        (AuditEvent.actor_id, actor_id),
        (AuditEvent.entity_id, entity_id),
        (AuditEvent.request_id, request_id),
    ):

        if value is not None:

            filters.append(field == value)

    if start is not None:

        filters.append(
            AuditEvent.created_at >=
            start.astimezone(timezone.utc)
        )

    if end is not None:

        filters.append(
            AuditEvent.created_at <
            end.astimezone(timezone.utc)
        )

    try:

        with Session(inquiries.engine) as session:

            with session.begin():

                total = session.scalar(
                    select(func.count())
                    .select_from(AuditEvent)
                    .where(*filters)
                ) or 0

                records = session.scalars(
                    select(AuditEvent)
                    .where(*filters)
                    .order_by(
                        AuditEvent.created_at.desc(),
                        AuditEvent.id.desc(),
                    )
                    .offset((page - 1) * page_size)
                    .limit(page_size)
                ).all()

                result = AuditPage(
                    items=[
                        normalize_record(record)
                        for record in records
                    ],
                    page=page,
                    page_size=page_size,
                    total=total,
                    has_next_page=page * page_size < total,
                )

                record_event(
                    session,
                    category="administration",
                    action="viewed",
                    entity_type="audit_events",
                    principal=principal,
                )

            return result

    except SQLAlchemyError:

        raise audit_storage_error() from None


@router.get(
    "/events/{event_id}",
    response_model=AuditRecord,
)
def get_audit_event(
    event_id: UUID,
    response: Response,
    principal: Administrator,
):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            with session.begin():

                event = session.get(
                    AuditEvent,
                    event_id,
                )

                if event is None:

                    raise HTTPException(
                        404,
                        "Audit event not found.",
                    )

                result = normalize_record(event)

                record_event(
                    session,
                    category="administration",
                    action="viewed",
                    entity_type="audit_events",
                    entity_id=event_id,
                    principal=principal,
                )

            return result

    except SQLAlchemyError:

        raise audit_storage_error() from None
