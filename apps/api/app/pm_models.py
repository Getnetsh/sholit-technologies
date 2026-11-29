"""Enterprise project management database models."""

from datetime import datetime, date, timezone
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)

from sqlalchemy.orm import Mapped, mapped_column

from app.inquiries import Base
import app.crm_models


PROJECT_STATUSES = (
    "planning",
    "in_progress",
    "on_hold",
    "under_review",
    "completed",
    "cancelled",
)

TASK_STATUSES = (
    "todo",
    "in_progress",
    "in_review",
    "done",
    "blocked",
    "cancelled",
)

MILESTONE_STATUSES = (
    "pending",
    "in_progress",
    "completed",
    "cancelled",
)

PM_PRIORITIES = (
    "low",
    "medium",
    "high",
    "urgent",
)

PROJECT_ROLES = (
    "manager",
    "developer",
    "designer",
    "tester",
    "member",
    "viewer",
)


def utc_now():
    return datetime.now(timezone.utc)


class ManagedProject(Base):

    __tablename__ = "pm_projects"

    __table_args__ = (
        CheckConstraint(
            "status IN ('planning', 'in_progress', "
            "'on_hold', 'under_review', "
            "'completed', 'cancelled')",
            name="ck_pm_project_status",
        ),
        CheckConstraint(
            "priority IN ('low', 'medium', 'high', 'urgent')",
            name="ck_pm_project_priority",
        ),
        CheckConstraint(
            "due_date IS NULL OR start_date IS NULL "
            "OR due_date >= start_date",
            name="ck_pm_project_dates",
        ),
        Index(
            "ix_pm_projects_status_created",
            "status",
            "created_at",
        ),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid,
        primary_key=True,
        default=uuid4,
    )

    lead_id: Mapped[UUID | None] = mapped_column(
        ForeignKey(
            "crm_leads.id",
            ondelete="RESTRICT",
        ),
        nullable=True,
        unique=True,
    )

    customer_id: Mapped[UUID | None] = mapped_column(
        ForeignKey(
            "crm_customers.id",
            ondelete="RESTRICT",
        ),
        nullable=True,
        index=True,
    )

    name: Mapped[str] = mapped_column(
        String(160),
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    status: Mapped[str] = mapped_column(
        String(24),
        default="planning",
    )

    priority: Mapped[str] = mapped_column(
        String(16),
        default="medium",
    )

    created_by: Mapped[UUID] = mapped_column(
        Uuid,
    )

    start_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    due_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
        index=True,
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


class ProjectMilestone(Base):

    __tablename__ = "pm_milestones"

    __table_args__ = (
        UniqueConstraint(
            "project_id",
            "id",
            name="uq_pm_milestone_project_id",
        ),
        CheckConstraint(
            "status IN ('pending', 'in_progress', "
            "'completed', 'cancelled')",
            name="ck_pm_milestone_status",
        ),
        Index(
            "ix_pm_milestones_project_due",
            "project_id",
            "due_date",
        ),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid,
        primary_key=True,
        default=uuid4,
    )

    project_id: Mapped[UUID] = mapped_column(
        ForeignKey(
            "pm_projects.id",
            ondelete="RESTRICT",
        ),
    )

    title: Mapped[str] = mapped_column(
        String(160),
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    status: Mapped[str] = mapped_column(
        String(24),
        default="pending",
    )

    due_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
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


class ProjectMember(Base):

    __tablename__ = "pm_members"

    __table_args__ = (
        CheckConstraint(
            "project_role IN ('manager', 'developer', "
            "'designer', 'tester', 'member', 'viewer')",
            name="ck_pm_member_role",
        ),
        Index(
            "ix_pm_members_staff",
            "staff_id",
        ),
    )

    project_id: Mapped[UUID] = mapped_column(
        ForeignKey(
            "pm_projects.id",
            ondelete="RESTRICT",
        ),
        primary_key=True,
    )

    staff_id: Mapped[UUID] = mapped_column(
        Uuid,
        primary_key=True,
    )

    project_role: Mapped[str] = mapped_column(
        String(24),
        default="member",
    )

    added_by: Mapped[UUID] = mapped_column(
        Uuid,
    )

    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )


class ProjectTask(Base):

    __tablename__ = "pm_tasks"

    __table_args__ = (
        ForeignKeyConstraint(
            ["project_id", "milestone_id"],
            ["pm_milestones.project_id", "pm_milestones.id"],
            name="fk_pm_task_project_milestone",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["project_id", "assignee_id"],
            ["pm_members.project_id", "pm_members.staff_id"],
            name="fk_pm_task_project_member",
            ondelete="RESTRICT",
        ),
        CheckConstraint(
            "status IN ('todo', 'in_progress', "
            "'in_review', 'done', 'blocked', 'cancelled')",
            name="ck_pm_task_status",
        ),
        CheckConstraint(
            "priority IN ('low', 'medium', 'high', 'urgent')",
            name="ck_pm_task_priority",
        ),
        CheckConstraint(
            "estimated_minutes IS NULL "
            "OR estimated_minutes >= 0",
            name="ck_pm_task_estimated_minutes",
        ),
        CheckConstraint(
            "due_date IS NULL OR start_date IS NULL "
            "OR due_date >= start_date",
            name="ck_pm_task_dates",
        ),
        Index(
            "ix_pm_tasks_project_status",
            "project_id",
            "status",
        ),
        Index(
            "ix_pm_tasks_assignee",
            "assignee_id",
        ),
        Index(
            "ix_pm_tasks_due",
            "due_date",
        ),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid,
        primary_key=True,
        default=uuid4,
    )

    project_id: Mapped[UUID] = mapped_column(
        ForeignKey(
            "pm_projects.id",
            ondelete="RESTRICT",
        ),
    )

    milestone_id: Mapped[UUID | None] = mapped_column(
        Uuid,
        nullable=True,
    )

    assignee_id: Mapped[UUID | None] = mapped_column(
        Uuid,
        nullable=True,
    )

    title: Mapped[str] = mapped_column(
        String(160),
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    status: Mapped[str] = mapped_column(
        String(24),
        default="todo",
    )

    priority: Mapped[str] = mapped_column(
        String(16),
        default="medium",
    )

    estimated_minutes: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    start_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    due_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    created_by: Mapped[UUID] = mapped_column(
        Uuid,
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


class ProjectActivity(Base):

    __tablename__ = "pm_activities"

    __table_args__ = (
        Index(
            "ix_pm_activities_project_created",
            "project_id",
            "created_at",
        ),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid,
        primary_key=True,
        default=uuid4,
    )

    project_id: Mapped[UUID] = mapped_column(
        ForeignKey(
            "pm_projects.id",
            ondelete="RESTRICT",
        ),
    )

    actor_id: Mapped[UUID | None] = mapped_column(
        Uuid,
        nullable=True,
    )

    activity_type: Mapped[str] = mapped_column(
        String(40),
    )

    description: Mapped[str] = mapped_column(
        Text,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )
