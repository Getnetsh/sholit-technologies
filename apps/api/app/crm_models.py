from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.inquiries import Base


LEAD_STATUSES = (
    "new",
    "contacted",
    "qualified",
    "proposal_sent",
    "negotiation",
    "won",
    "lost",
)

LEAD_PRIORITIES = (
    "low",
    "medium",
    "high",
    "urgent",
)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Customer(Base):
    __tablename__ = "crm_customers"

    id: Mapped[UUID] = mapped_column(
        Uuid,
        primary_key=True,
        default=uuid4,
    )

    name: Mapped[str] = mapped_column(String(160))

    email: Mapped[str] = mapped_column(
        String(254),
        index=True,
    )

    company: Mapped[str | None] = mapped_column(
        String(160),
    )

    telephone: Mapped[str | None] = mapped_column(
        String(160),
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
    )


class Lead(Base):
    __tablename__ = "crm_leads"

    __table_args__ = (
        CheckConstraint(
            "status IN ('new', 'contacted', 'qualified', "
            "'proposal_sent', 'negotiation', 'won', 'lost')",
            name="ck_crm_leads_status",
        ),
        CheckConstraint(
            "priority IN ('low', 'medium', 'high', 'urgent')",
            name="ck_crm_leads_priority",
        ),
        Index(
            "ix_crm_leads_status_created_at",
            "status",
            "created_at",
        ),
        Index(
            "ix_crm_leads_next_follow_up_at",
            "next_follow_up_at",
        ),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid,
        primary_key=True,
        default=uuid4,
    )

    submission_id: Mapped[UUID | None] = mapped_column(
        ForeignKey(
            "submissions.id",
            ondelete="RESTRICT",
        ),
        unique=True,
    )

    customer_id: Mapped[UUID | None] = mapped_column(
        ForeignKey(
            "crm_customers.id",
            ondelete="SET NULL",
        ),
        index=True,
    )

    title: Mapped[str] = mapped_column(String(160))

    status: Mapped[str] = mapped_column(
        String(24),
        default="new",
    )

    priority: Mapped[str] = mapped_column(
        String(16),
        default="medium",
    )

    assigned_to: Mapped[UUID | None] = mapped_column(
        Uuid,
        index=True,
    )

    next_follow_up_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
    )


class LeadActivity(Base):
    __tablename__ = "crm_activities"

    __table_args__ = (
        Index(
            "ix_crm_activities_lead_created_at",
            "lead_id",
            "created_at",
        ),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid,
        primary_key=True,
        default=uuid4,
    )

    lead_id: Mapped[UUID] = mapped_column(
        ForeignKey(
            "crm_leads.id",
            ondelete="RESTRICT",
        ),
    )

    actor_id: Mapped[UUID | None] = mapped_column(Uuid)

    activity_type: Mapped[str] = mapped_column(
        String(40),
    )

    description: Mapped[str] = mapped_column(Text)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )
