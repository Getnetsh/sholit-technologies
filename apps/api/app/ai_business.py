"""Protected read-only business AI operations."""

from typing import Annotated
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
)

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import inquiries

from app.crm_models import Lead

from app.crm_security import (
    CRMPrincipal,
    require_crm_read,
)

from app.pm_security import (
    PMPrincipal,
    verified_pm_principal,
    require_project_read,
)

from app.pm_team_service import build_project_progress

from app.ai_business_schemas import (
    AIRequest,
    LeadAnalysisResponse,
    ProjectPlanResponse,
)

from app.ai_business_service import (
    analyze_lead,
    plan_project,
)
from app.audit_security import record_ai_completion


router = APIRouter(
    prefix="/api/v1/admin/ai",
    tags=["business AI"],
)


CRMUser = Annotated[
    CRMPrincipal,
    Depends(require_crm_read),
]

ProjectUser = Annotated[
    PMPrincipal,
    Depends(verified_pm_principal),
]


@router.post(
    "/crm/leads/{lead_id}/analyze",
    response_model=LeadAnalysisResponse,
)
def analyze_crm_lead(
    lead_id: UUID,
    payload: AIRequest,
    response: Response,
    principal: CRMUser,
):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            lead = session.get(Lead, lead_id)

            if lead is None:

                raise HTTPException(
                    404,
                    "Lead not found.",
                )

            session.expunge(lead)

    except SQLAlchemyError as error:

        raise HTTPException(
            503,
            "CRM information is temporarily unavailable.",
        ) from error

    result = analyze_lead(
        lead,
        requested=payload.use_external_ai,
    )

    record_ai_completion(principal, "lead", lead_id)

    return result


@router.post(
    "/projects/{project_id}/plan",
    response_model=ProjectPlanResponse,
)
def generate_project_plan(
    project_id: UUID,
    payload: AIRequest,
    response: Response,
    principal: ProjectUser,
):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            project = require_project_read(
                session,
                project_id,
                principal,
            )

            progress = build_project_progress(
                session,
                project_id,
                principal,
            )

            session.expunge(project)

    except SQLAlchemyError as error:

        raise HTTPException(
            503,
            "Project information is temporarily unavailable.",
        ) from error

    result = plan_project(
        project,
        progress,
        requested=payload.use_external_ai,
    )

    record_ai_completion(principal, "project", project_id)

    return result
