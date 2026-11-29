"""Protected enterprise audit event database model."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Index,
    String,
    Uuid,
    event,
)

from sqlalchemy.orm import Mapped, mapped_column

from app.inquiries import Base


AUDIT_CATEGORIES = (
    "authentication",
    "administration",
    "crm",
    "projects",
    "ai",
    "content",
    "careers",
    "security",
)

AUDIT_OUTCOMES = (
    "success",
    "failure",
    "denied",
)

AUDIT_ROLES = (
    "super_admin",
    "admin",
    "support_manager",
    "content_editor",
    "hr_manager",
    "employee",
    "customer",
    "anonymous",
    "system",
    "unknown",
)

AUDIT_ACTIONS = (
    "created",
    "updated",
    "deleted",
    "assigned",
    "unassigned",
    "status_changed",
    "role_changed",
    "converted",
    "published",
    "unpublished",
    "login",
    "logout",
    "password_reset",
    "access_requested",
    "analysis_requested",
    "analysis_completed",
    "exported",
    "viewed",
)

AUDIT_ENTITY_TYPES = (
    "account",
    "session",
    "lead",
    "customer",
    "lead_activity",
    "project",
    "task",
    "milestone",
    "project_member",
    "content_entry",
    "job_application",
    "resume",
    "submission",
    "ai_analysis",
    "business_insights",
    "audit_events",
    "system",
)


def utc_now():
    return datetime.now(timezone.utc)


def enum_check(column, values):
    literals = ", ".join("'" + value + "'" for value in values)
    return f"{column} IN ({literals})"


class AuditEvent(Base):

    __tablename__ = "audit_events"

    __table_args__ = (
        CheckConstraint(
            enum_check("category", AUDIT_CATEGORIES),
            name="ck_audit_category",
        ),
        CheckConstraint(
            enum_check("outcome", AUDIT_OUTCOMES),
            name="ck_audit_outcome",
        ),
        CheckConstraint(
            enum_check("actor_role", AUDIT_ROLES),
            name="ck_audit_actor_role",
        ),
        CheckConstraint(
            enum_check("action", AUDIT_ACTIONS),
            name="ck_audit_action",
        ),
        CheckConstraint(
            enum_check("entity_type", AUDIT_ENTITY_TYPES),
            name="ck_audit_entity_type",
        ),
        CheckConstraint(
            "(actor_role IN ('anonymous', 'system', 'unknown') "
            "AND actor_id IS NULL) OR "
            "(actor_role NOT IN ('anonymous', 'system', 'unknown') "
            "AND actor_id IS NOT NULL)",
            name="ck_audit_actor_identity",
        ),
        Index(
            "ix_audit_events_created",
            "created_at",
            "id",
        ),
        Index(
            "ix_audit_events_actor_created",
            "actor_id",
            "created_at",
        ),
        Index(
            "ix_audit_events_category_created",
            "category",
            "created_at",
        ),
        Index(
            "ix_audit_events_entity",
            "entity_type",
            "entity_id",
        ),
        Index(
            "ix_audit_events_outcome_created",
            "outcome",
            "created_at",
        ),
        Index(
            "ix_audit_events_request",
            "request_id",
        ),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid,
        primary_key=True,
        default=uuid4,
    )

    actor_id: Mapped[UUID | None] = mapped_column(
        Uuid,
        nullable=True,
    )

    actor_role: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
    )

    category: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
    )

    action: Mapped[str] = mapped_column(
        String(40),
        nullable=False,
    )

    entity_type: Mapped[str] = mapped_column(
        String(40),
        nullable=False,
    )

    entity_id: Mapped[UUID | None] = mapped_column(
        Uuid,
        nullable=True,
    )

    outcome: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
    )

    request_id: Mapped[UUID] = mapped_column(
        Uuid,
        nullable=False,
        default=uuid4,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )


@event.listens_for(AuditEvent, "before_update")
@event.listens_for(AuditEvent, "before_delete")
def reject_audit_mutation(mapper, connection, target):
    raise ValueError("Audit events are append-only.")
