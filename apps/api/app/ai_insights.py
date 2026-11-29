"""Administrator-only business intelligence operations."""

import json

from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
)

from pydantic import BaseModel, Field

from sqlalchemy import select, func
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import inquiries

from app.crm_models import Lead, Customer

from app.pm_models import (
    ManagedProject,
    ProjectTask,
    ProjectMilestone,
)

from app.pm_security import (
    PMPrincipal,
    require_pm_admin,
)

from app.ai_business_schemas import (
    AIRequest,
    Recommendation,
)

from app.ai_business_service import (
    external_enabled,
    parse_recommendation,
)

from app.ai_provider import generate_text
from app.ai_monitor import usage_monitor
from app.audit_security import record_ai_completion


router = APIRouter(
    prefix="/api/v1/admin/ai",
    tags=["AI intelligence and monitoring"],
)


Administrator = Annotated[
    PMPrincipal,
    Depends(require_pm_admin),
]


class BusinessMetrics(BaseModel):

    total_customers: int = Field(ge=0)
    total_leads: int = Field(ge=0)
    open_leads: int = Field(ge=0)
    won_leads: int = Field(ge=0)
    lost_leads: int = Field(ge=0)
    unassigned_open_leads: int = Field(ge=0)
    overdue_follow_ups: int = Field(ge=0)

    conversion_rate: float = Field(ge=0, le=100)

    total_projects: int = Field(ge=0)
    active_projects: int = Field(ge=0)
    completed_projects: int = Field(ge=0)
    cancelled_projects: int = Field(ge=0)
    overdue_projects: int = Field(ge=0)

    total_tasks: int = Field(ge=0)
    completed_tasks: int = Field(ge=0)
    cancelled_tasks: int = Field(ge=0)
    overdue_tasks: int = Field(ge=0)
    blocked_tasks: int = Field(ge=0)

    completion_rate: float = Field(ge=0, le=100)

    total_milestones: int = Field(ge=0)
    completed_milestones: int = Field(ge=0)

    generated_at: datetime
    timezone: Literal["UTC"] = "UTC"


class BusinessInsightResponse(BaseModel):

    source: Literal["rules", "ai"]
    metrics: BusinessMetrics
    recommendation: Recommendation
    requires_human_review: Literal[True] = True


class UsageResponse(BaseModel):

    scope: Literal["current_process"]

    started_at: datetime
    generated_at: datetime

    generation_attempts: int = Field(ge=0)
    successful_generations: int = Field(ge=0)

    status_counts: dict[str, int]

    input_tokens: int = Field(ge=0)
    output_tokens: int = Field(ge=0)
    total_tokens: int = Field(ge=0)

    attempts_with_reported_usage: int = Field(ge=0)


def count(session, model, *conditions):

    return int(
        session.scalar(
            select(func.count())
            .select_from(model)
            .where(*conditions)
        ) or 0
    )


def percentage(numerator, denominator):

    return (
        round(numerator / denominator * 100, 2)
        if denominator
        else 0.0
    )


def build_metrics(session, now=None):

    now = now or datetime.now(timezone.utc)
    today = now.date()

    open_lead = Lead.status.not_in(["won", "lost"])

    active_project = ManagedProject.status.not_in(
        ["completed", "cancelled"]
    )

    active_project_ids = select(
        ManagedProject.id
    ).where(active_project)

    active_task = ProjectTask.status.not_in(
        ["done", "cancelled"]
    )

    total_leads = count(session, Lead)

    won_leads = count(
        session,
        Lead,
        Lead.status == "won",
    )

    total_tasks = count(session, ProjectTask)

    completed_tasks = count(
        session,
        ProjectTask,
        ProjectTask.status == "done",
    )

    cancelled_tasks = count(
        session,
        ProjectTask,
        ProjectTask.status == "cancelled",
    )

    return BusinessMetrics(

        total_customers=count(session, Customer),

        total_leads=total_leads,

        open_leads=count(
            session, Lead, open_lead,
        ),

        won_leads=won_leads,

        lost_leads=count(
            session, Lead, Lead.status == "lost",
        ),

        unassigned_open_leads=count(
            session,
            Lead,
            open_lead,
            Lead.assigned_to.is_(None),
        ),

        overdue_follow_ups=count(
            session,
            Lead,
            open_lead,
            Lead.next_follow_up_at < now,
        ),

        conversion_rate=percentage(
            won_leads,
            total_leads,
        ),

        total_projects=count(
            session, ManagedProject,
        ),

        active_projects=count(
            session,
            ManagedProject,
            active_project,
        ),

        completed_projects=count(
            session,
            ManagedProject,
            ManagedProject.status == "completed",
        ),

        cancelled_projects=count(
            session,
            ManagedProject,
            ManagedProject.status == "cancelled",
        ),

        overdue_projects=count(
            session,
            ManagedProject,
            active_project,
            ManagedProject.due_date < today,
        ),

        total_tasks=total_tasks,

        completed_tasks=completed_tasks,

        cancelled_tasks=cancelled_tasks,

        overdue_tasks=count(
            session,
            ProjectTask,
            active_task,
            ProjectTask.project_id.in_(active_project_ids),
            ProjectTask.due_date < today,
        ),

        blocked_tasks=count(
            session,
            ProjectTask,
            ProjectTask.project_id.in_(active_project_ids),
            ProjectTask.status == "blocked",
        ),

        completion_rate=percentage(
            completed_tasks,
            total_tasks - cancelled_tasks,
        ),

        total_milestones=count(
            session,
            ProjectMilestone,
        ),

        completed_milestones=count(
            session,
            ProjectMilestone,
            ProjectMilestone.status == "completed",
        ),

        generated_at=now,
    )


def rule_insights(metrics):

    actions = []
    risk = "low"

    if metrics.overdue_follow_ups:

        risk = "high"

        actions.append(
            "Review overdue CRM follow-ups with responsible staff."
        )

    if metrics.overdue_projects or metrics.overdue_tasks:

        risk = "high"

        actions.append(
            "Review overdue delivery commitments and recovery plans."
        )

    if metrics.blocked_tasks:

        if risk == "low":
            risk = "medium"

        actions.append(
            "Investigate blocked tasks and remove delivery obstacles."
        )

    if metrics.unassigned_open_leads:

        if risk == "low":
            risk = "medium"

        actions.append(
            "Review assignment of open sales opportunities."
        )

    if not actions:

        actions.append(
            "Review current business metrics and upcoming commitments."
        )

    if not metrics.total_leads and not metrics.total_projects:

        summary = (
            "There are no recorded leads or projects to assess. "
            "Collect business records before drawing conclusions."
        )

    else:

        summary = (
            "Operational recommendations based on the recorded "
            "CRM pipeline and project delivery metrics."
        )

    return Recommendation(
        summary=summary,
        risk=risk,
        next_actions=actions[:5],
    )


def analyze_metrics(metrics, requested=False):

    recommendation = rule_insights(metrics)
    source = "rules"

    # No names, record identifiers, descriptions or contact
    # information are included in this external context.

    context = metrics.model_dump(
        mode="json",
        exclude={"generated_at", "timezone"},
    )

    if (
        external_enabled(requested)
        and (
            metrics.total_leads
            or metrics.total_projects
        )
    ):

        instructions = (
            "Analyze the supplied aggregate business metrics. "
            "Return a single JSON object matching the schema. "
            "Do not invent trends, revenue, budgets or predictions. "
            "These values represent one snapshot, not historical data. "
            "Do not make staff performance judgments. "
            "Recommendations require human review. "
            "Schema: "
            + json.dumps(
                Recommendation.model_json_schema(),
                separators=(",", ":"),
            )
        )

        result = generate_text(
            instructions=instructions,
            user_input=json.dumps(
                context,
                separators=(",", ":"),
            ),
            max_output_tokens=1000,
        )

        if result.status == "success":

            validated = parse_recommendation(
                result.text,
                Recommendation,
            )

            if validated is not None:

                # Do not let generated advice suppress known
                # operational risk from deterministic checks.

                levels = {
                    "low": 0,
                    "medium": 1,
                    "high": 2,
                }

                if levels[validated.risk] >= levels[recommendation.risk]:

                    recommendation = validated
                    source = "ai"

    return BusinessInsightResponse(
        source=source,
        metrics=metrics,
        recommendation=recommendation,
    )


def load_metrics():

    try:

        with Session(inquiries.engine) as session:

            if session.get_bind().dialect.name == "postgresql":

                from sqlalchemy import text

                session.execute(
                    text(
                        "SET TRANSACTION ISOLATION LEVEL "
                        "REPEATABLE READ, READ ONLY"
                    )
                )

            return build_metrics(session)

    except SQLAlchemyError as error:

        raise HTTPException(
            503,
            "Business metrics are temporarily unavailable.",
        ) from error


@router.get(
    "/insights",
    response_model=BusinessMetrics,
)
def business_insights(
    response: Response,
    principal: Administrator,
):

    response.headers["Cache-Control"] = "no-store"

    return load_metrics()


@router.post(
    "/insights/analyze",
    response_model=BusinessInsightResponse,
)
def analyze_business(
    payload: AIRequest,
    response: Response,
    principal: Administrator,
):

    response.headers["Cache-Control"] = "no-store"

    result = analyze_metrics(
        load_metrics(),
        requested=payload.use_external_ai,
    )

    record_ai_completion(principal, "business_insights")

    return result


@router.get(
    "/usage",
    response_model=UsageResponse,
)
def ai_usage(
    response: Response,
    principal: Administrator,
):

    response.headers["Cache-Control"] = "no-store"

    return UsageResponse.model_validate(
        usage_monitor.snapshot()
    )
