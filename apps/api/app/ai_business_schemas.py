"""Validated business AI recommendations."""

from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
)


ShortText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=400,
    ),
]

SummaryText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=800,
    ),
]


class AIRequest(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        strict=True,
    )

    use_external_ai: bool = False


class Recommendation(BaseModel):

    model_config = ConfigDict(extra="forbid")

    summary: SummaryText

    risk: Literal["low", "medium", "high"]

    next_actions: list[ShortText] = Field(
        min_length=1,
        max_length=5,
    )


class LeadAdvice(Recommendation):

    suggested_priority: Literal[
        "low",
        "medium",
        "high",
        "urgent",
    ]

    qualification: Literal[
        "unassessed",
        "needs_follow_up",
        "qualified",
        "closed",
    ]


class ProjectAdvice(Recommendation):

    suggested_tasks: list[ShortText] = Field(
        min_length=1,
        max_length=6,
    )

    suggested_milestones: list[ShortText] = Field(
        min_length=1,
        max_length=4,
    )


class LeadAnalysisResponse(BaseModel):

    source: Literal["rules", "ai"]

    recommendation: LeadAdvice

    requires_human_review: Literal[True] = True


class ProjectPlanResponse(BaseModel):

    source: Literal["rules", "ai"]

    recommendation: ProjectAdvice

    requires_human_review: Literal[True] = True
