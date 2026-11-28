"""Protected enterprise project management endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
)

from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app import inquiries

from app.pm_models import (
    ManagedProject,
    ProjectMember,
)

from app.pm_security import (
    PMPrincipal,
    verified_pm_principal,
    require_pm_admin,
    require_project_read,
    is_pm_admin,
)

from app.pm_schemas import (
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse,
    ProjectPage,
    ProjectStatus,
    Priority,
    LeadConversion,
)

from app.pm_service import (
    create_project,
    convert_lead,
    update_project,
)


router = APIRouter(
    prefix="/api/v1/admin/pm",
    tags=["project management"],
)

Principal = Annotated[
    PMPrincipal,
    Depends(verified_pm_principal),
]

Administrator = Annotated[
    PMPrincipal,
    Depends(require_pm_admin),
]

PageNumber = Annotated[
    int,
    Query(ge=1, le=10000),
]

PageSize = Annotated[
    int,
    Query(ge=1, le=100),
]

SearchText = Annotated[
    str | None,
    Query(max_length=160),
]


def storage_error():

    return HTTPException(
        status_code=503,
        detail="Project storage temporarily unavailable.",
    )


def conflict_error():

    return HTTPException(
        status_code=409,
        detail="Project operation conflicts with existing data.",
    )


def search_pattern(value: str):

    escaped = (
        value.strip()
        .replace("!", "!!")
        .replace("%", "!%")
        .replace("_", "!_")
    )

    return f"%{escaped}%"


@router.get(
    "/projects",
    response_model=ProjectPage,
)
def list_projects(
    response: Response,
    principal: Principal,
    status: ProjectStatus | None = None,
    priority: Priority | None = None,
    search: SearchText = None,
    page: PageNumber = 1,
    page_size: PageSize = 25,
):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            conditions = []

            if not is_pm_admin(principal):

                conditions.append(
                    select(ProjectMember.project_id)
                    .where(
                        ProjectMember.project_id
                        == ManagedProject.id,
                        ProjectMember.staff_id
                        == principal.user_id,
                    )
                    .exists()
                )

            if status is not None:

                conditions.append(
                    ManagedProject.status == status
                )

            if priority is not None:

                conditions.append(
                    ManagedProject.priority == priority
                )

            if search and search.strip():

                conditions.append(
                    ManagedProject.name.ilike(
                        search_pattern(search),
                        escape="!",
                    )
                )

            total = session.scalar(
                select(func.count())
                .select_from(ManagedProject)
                .where(*conditions)
            )

            projects = session.scalars(
                select(ManagedProject)
                .where(*conditions)
                .order_by(
                    ManagedProject.created_at.desc(),
                    ManagedProject.id.desc(),
                )
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()

            return ProjectPage(
                items=[
                    ProjectResponse.model_validate(project)
                    for project in projects
                ],
                page=page,
                page_size=page_size,
                total=total or 0,
                has_next_page=(
                    page * page_size < (total or 0)
                ),
            )

    except SQLAlchemyError as error:

        raise storage_error() from error


@router.post(
    "/projects",
    response_model=ProjectResponse,
    status_code=201,
)
def create_project_endpoint(
    payload: ProjectCreate,
    response: Response,
    principal: Administrator,
):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            with session.begin():

                project = create_project(
                    session,
                    payload,
                    principal,
                )

                result = ProjectResponse.model_validate(
                    project
                )

            return result

    except IntegrityError as error:

        raise conflict_error() from error

    except SQLAlchemyError as error:

        raise storage_error() from error


@router.post(
    "/projects/convert",
    response_model=ProjectResponse,
    status_code=201,
)
def convert_lead_endpoint(
    payload: LeadConversion,
    response: Response,
    principal: Administrator,
):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            with session.begin():

                project = convert_lead(
                    session,
                    payload,
                    principal,
                )

                result = ProjectResponse.model_validate(
                    project
                )

            return result

    except IntegrityError as error:

        raise conflict_error() from error

    except SQLAlchemyError as error:

        raise storage_error() from error


@router.get(
    "/projects/{project_id}",
    response_model=ProjectResponse,
)
def get_project(
    project_id: UUID,
    response: Response,
    principal: Principal,
):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            project = require_project_read(
                session,
                project_id,
                principal,
            )

            return ProjectResponse.model_validate(
                project
            )

    except SQLAlchemyError as error:

        raise storage_error() from error


@router.patch(
    "/projects/{project_id}",
    response_model=ProjectResponse,
)
def update_project_endpoint(
    project_id: UUID,
    payload: ProjectUpdate,
    response: Response,
    principal: Principal,
):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            with session.begin():

                project = update_project(
                    session,
                    project_id,
                    payload,
                    principal,
                )

                result = ProjectResponse.model_validate(
                    project
                )

            return result

    except IntegrityError as error:

        raise conflict_error() from error

    except SQLAlchemyError as error:

        raise storage_error() from error
