from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.inquiries import Email, ShortText

LeadStatus = Literal[
    "new",
    "contacted",
    "qualified",
    "proposal_sent",
    "negotiation",
    "won",
    "lost",
]

LeadPriority = Literal[
    "low",
    "medium",
    "high",
    "urgent",
]

ActivityType = Literal[
    "note",
    "call",
    "email",
    "meeting",
    "follow_up",
]

ActivityDescription = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=5000,
    ),
]


class CRMRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CRMResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)


def normalize_datetime(
    value: datetime | None,
) -> datetime | None:
    if value is None:
        return None

    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError(
            "A timezone-aware datetime is required."
        )

    return value.astimezone(UTC)


def ensure_utc_datetime(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        return value.replace(tzinfo=UTC)

    return value.astimezone(UTC)


UtcDateTime = Annotated[
    datetime,
    AfterValidator(ensure_utc_datetime),
]


class CustomerCreate(CRMRequest):
    name: ShortText
    email: Email
    company: ShortText | None = None
    telephone: ShortText | None = None


class CustomerResponse(CRMResponse):
    id: UUID
    name: str
    email: str
    company: str | None
    telephone: str | None
    created_at: UtcDateTime
    updated_at: UtcDateTime


class LeadCreate(CRMRequest):
    title: ShortText
    customer_id: UUID | None = None
    customer: CustomerCreate | None = None
    priority: LeadPriority = "medium"
    next_follow_up_at: datetime | None = None

    @model_validator(mode="after")
    def validate_customer(self):
        if (
            self.customer_id is not None
            and self.customer is not None
        ):
            raise ValueError(
                "Provide customer_id or customer, not both."
            )

        return self

    @field_validator("next_follow_up_at")
    @classmethod
    def validate_follow_up(cls, value):
        return normalize_datetime(value)


class LeadUpdate(CRMRequest):
    title: ShortText | None = None
    status: LeadStatus | None = None
    priority: LeadPriority | None = None
    next_follow_up_at: datetime | None = None

    @model_validator(mode="after")
    def validate_changes(self):
        if not self.model_fields_set:
            raise ValueError(
                "At least one update field is required."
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

    @field_validator("next_follow_up_at")
    @classmethod
    def validate_follow_up(cls, value):
        return normalize_datetime(value)


class LeadAssignment(CRMRequest):
    assigned_to: UUID | None


class LeadResponse(CRMResponse):
    id: UUID
    submission_id: UUID | None
    customer_id: UUID | None
    title: str
    status: LeadStatus
    priority: LeadPriority
    assigned_to: UUID | None
    next_follow_up_at: UtcDateTime | None
    created_at: UtcDateTime
    updated_at: UtcDateTime


class LeadDetailResponse(LeadResponse):
    customer: CustomerResponse | None = None
    source_kind: Literal["contact", "project"] | None = None


class ActivityCreate(CRMRequest):
    activity_type: ActivityType
    description: ActivityDescription


class ActivityResponse(CRMResponse):
    id: UUID
    lead_id: UUID
    actor_id: UUID | None
    activity_type: str
    description: str
    created_at: UtcDateTime


class LeadPage(BaseModel):
    items: list[LeadResponse]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    has_next_page: bool


class CustomerPage(BaseModel):
    items: list[CustomerResponse]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    has_next_page: bool


class ActivityPage(BaseModel):
    items: list[ActivityResponse]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    has_next_page: bool


class PipelineCounts(BaseModel):
    new: int = Field(ge=0)
    contacted: int = Field(ge=0)
    qualified: int = Field(ge=0)
    proposal_sent: int = Field(ge=0)
    negotiation: int = Field(ge=0)
    won: int = Field(ge=0)
    lost: int = Field(ge=0)


class CRMSummary(BaseModel):
    total_leads: int = Field(ge=0)
    total_customers: int = Field(ge=0)
    open_leads: int = Field(ge=0)
    won_leads: int = Field(ge=0)
    lost_leads: int = Field(ge=0)
    unassigned_leads: int = Field(ge=0)
    overdue_follow_ups: int = Field(ge=0)
    conversion_rate: float = Field(ge=0, le=100)
    pipeline: PipelineCounts
    generated_at: UtcDateTime
    timezone: Literal["UTC"] = "UTC"


class StaffResponse(CRMResponse):
    id: UUID
    email: str
    role: Literal[
        "super_admin",
        "admin",
        "support_manager",
    ]


class StaffPage(BaseModel):
    items: list[StaffResponse]
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)
    total: int = Field(ge=0)
    has_next_page: bool
