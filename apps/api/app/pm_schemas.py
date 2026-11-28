"""Validated project management API schemas."""

from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)


ProjectStatus = Literal[
    "planning",
    "in_progress",
    "on_hold",
    "under_review",
    "completed",
    "cancelled",
]

TaskStatus = Literal[
    "todo",
    "in_progress",
    "in_review",
    "done",
    "blocked",
    "cancelled",
]

MilestoneStatus = Literal[
    "pending",
    "in_progress",
    "completed",
    "cancelled",
]

Priority = Literal[
    "low",
    "medium",
    "high",
    "urgent",
]

ProjectRole = Literal[
    "manager",
    "developer",
    "designer",
    "tester",
    "member",
    "viewer",
]

Title = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=160,
    ),
]

Description = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        max_length=10000,
    ),
]

EstimatedMinutes = Annotated[
    int,
    Field(
        strict=True,
        ge=0,
        le=10000000,
    ),
]


class PMRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")


class PMResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)


class ScheduledRequest(PMRequest):

    start_date: date | None = None
    due_date: date | None = None

    @model_validator(mode="after")
    def validate_dates(self):

        if (
            self.start_date is not None
            and self.due_date is not None
            and self.due_date < self.start_date
        ):
            raise ValueError(
                "Due date cannot precede start date."
            )

        return self


class ProjectCreate(ScheduledRequest):

    name: Title

    description: Description | None = None

    customer_id: UUID | None = None

    priority: Priority = "medium"


class LeadConversion(ScheduledRequest):

    lead_id: UUID

    name: Title | None = None

    description: Description | None = None


class ProjectUpdate(ScheduledRequest):

    name: Title | None = None

    description: Description | None = None

    status: ProjectStatus | None = None

    priority: Priority | None = None

    @model_validator(mode="after")
    def validate_update(self):

        if not self.model_fields_set:

            raise ValueError(
                "At least one field must be provided."
            )

        for field in ("name", "status", "priority"):

            if (
                field in self.model_fields_set
                and getattr(self, field) is None
            ):
                raise ValueError(
                    f"{field} cannot be null."
                )

        return self


class ProjectResponse(PMResponse):

    id: UUID
    lead_id: UUID | None
    customer_id: UUID | None

    name: str
    description: str | None

    status: ProjectStatus
    priority: Priority

    created_by: UUID

    start_date: date | None
    due_date: date | None

    created_at: datetime
    updated_at: datetime


class TaskCreate(ScheduledRequest):

    title: Title

    description: Description | None = None

    milestone_id: UUID | None = None

    assignee_id: UUID | None = None

    priority: Priority = "medium"

    estimated_minutes: EstimatedMinutes | None = None


class TaskUpdate(ScheduledRequest):

    title: Title | None = None

    description: Description | None = None

    status: TaskStatus | None = None

    priority: Priority | None = None

    milestone_id: UUID | None = None

    assignee_id: UUID | None = None

    estimated_minutes: EstimatedMinutes | None = None

    @model_validator(mode="after")
    def validate_update(self):

        if not self.model_fields_set:
            raise ValueError(
                "At least one field must be provided."
            )

        for field in ("title", "status", "priority"):

            if (
                field in self.model_fields_set
                and getattr(self, field) is None
            ):
                raise ValueError(
                    f"{field} cannot be null."
                )

        return self


class TaskProgressUpdate(PMRequest):

    status: TaskStatus


class TaskResponse(PMResponse):

    id: UUID
    project_id: UUID

    milestone_id: UUID | None
    assignee_id: UUID | None

    title: str
    description: str | None

    status: TaskStatus
    priority: Priority

    estimated_minutes: int | None

    start_date: date | None
    due_date: date | None

    created_by: UUID

    created_at: datetime
    updated_at: datetime


class MilestoneCreate(PMRequest):

    title: Title

    description: Description | None = None

    due_date: date | None = None


class MilestoneUpdate(PMRequest):

    title: Title | None = None

    description: Description | None = None

    status: MilestoneStatus | None = None

    due_date: date | None = None

    @model_validator(mode="after")
    def validate_update(self):

        if not self.model_fields_set:
            raise ValueError(
                "At least one field must be provided."
            )

        for field in ("title", "status"):

            if (
                field in self.model_fields_set
                and getattr(self, field) is None
            ):
                raise ValueError(
                    f"{field} cannot be null."
                )

        return self


class MilestoneResponse(PMResponse):

    id: UUID
    project_id: UUID

    title: str
    description: str | None

    status: MilestoneStatus

    due_date: date | None

    created_at: datetime
    updated_at: datetime


class MemberCreate(PMRequest):

    staff_id: UUID

    project_role: ProjectRole = "member"


class MemberUpdate(PMRequest):

    project_role: ProjectRole


class MemberResponse(PMResponse):

    project_id: UUID
    staff_id: UUID

    project_role: ProjectRole

    added_by: UUID
    joined_at: datetime


class ActivityResponse(PMResponse):

    id: UUID
    project_id: UUID

    actor_id: UUID | None

    activity_type: str
    description: str

    created_at: datetime


class ProjectProgress(PMResponse):

    total_tasks: int = Field(ge=0)

    completed_tasks: int = Field(ge=0)

    cancelled_tasks: int = Field(ge=0)

    overdue_tasks: int = Field(ge=0)

    completion_rate: float = Field(
        ge=0,
        le=100,
    )


class ProjectPage(PMResponse):

    items: list[ProjectResponse]

    page: int = Field(ge=1)

    page_size: int = Field(ge=1, le=100)

    total: int = Field(ge=0)

    has_next_page: bool


class TaskPage(PMResponse):

    items: list[TaskResponse]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    has_next_page: bool


class MilestonePage(PMResponse):

    items: list[MilestoneResponse]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    has_next_page: bool


class MemberPage(PMResponse):

    items: list[MemberResponse]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    has_next_page: bool


class ActivityPage(PMResponse):

    items: list[ActivityResponse]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    has_next_page: bool


class PMStaffResponse(PMResponse):

    id: UUID
    email: str

    role: Literal[
        "super_admin",
        "admin",
        "support_manager",
        "employee",
    ]


class PMStaffPage(PMResponse):

    items: list[PMStaffResponse]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    has_next_page: bool
