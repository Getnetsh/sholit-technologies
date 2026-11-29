"""Project membership and reporting endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    Response,
)

from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app import inquiries

from app.pm import (
    PageNumber,
    PageSize,
    storage_error,
    conflict_error,
)

from app.pm_work import (
    read_operation,
    write_operation,
    paginate,
)

from app.pm_models import (
    ProjectMember,
    ProjectActivity,
)

from app.pm_security import (
    PMPrincipal,
    verified_pm_principal,
    require_pm_admin,
    require_project_read,
)

from app.pm_schemas import (
    MemberCreate,
    MemberUpdate,
    MemberResponse,
    MemberPage,
    ActivityResponse,
    ActivityPage,
    ProjectProgress,
    PMStaffResponse,
    PMStaffPage,
)

from app.pm_staff import list_pm_staff

from app import pm_team_service as team


router = APIRouter(
    prefix="/api/v1/admin/pm",
    tags=["project team and reporting"],
)

Principal = Annotated[
    PMPrincipal,
    Depends(verified_pm_principal),
]

Administrator = Annotated[
    PMPrincipal,
    Depends(require_pm_admin),
]


@router.get(
    "/staff",
    response_model=PMStaffPage,
)
def staff_directory(
    response: Response,
    principal: Administrator,
    page: PageNumber = 1,
    page_size: PageSize = 25,
):

    def operation(session):

        total, items = list_pm_staff(
            session,
            page,
            page_size,
        )

        return PMStaffPage(
            items=[
                PMStaffResponse.model_validate(dict(item))
                for item in items
            ],
            page=page,
            page_size=page_size,
            total=total,
            has_next_page=page * page_size < total,
        )

    return read_operation(response, operation)


@router.get(
    "/projects/{project_id}/members",
    response_model=MemberPage,
)
def list_members(
    project_id: UUID,
    response: Response,
    principal: Principal,
    page: PageNumber = 1,
    page_size: PageSize = 25,
):

    def operation(session):

        require_project_read(
            session,
            project_id,
            principal,
        )

        condition = (
            ProjectMember.project_id == project_id
        )

        total = session.scalar(
            select(func.count())
            .select_from(ProjectMember)
            .where(condition)
        ) or 0

        items = session.scalars(
            select(ProjectMember)
            .where(condition)
            .order_by(
                ProjectMember.joined_at,
                ProjectMember.staff_id,
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()

        return MemberPage(
            items=[
                MemberResponse.model_validate(item)
                for item in items
            ],
            page=page,
            page_size=page_size,
            total=total,
            has_next_page=page * page_size < total,
        )

    return read_operation(response, operation)


@router.post(
    "/projects/{project_id}/members",
    response_model=MemberResponse,
    status_code=201,
)
def add_member(
    project_id: UUID,
    payload: MemberCreate,
    response: Response,
    principal: Administrator,
):

    return write_operation(
        response,
        lambda session: team.add_member(
            session,
            project_id,
            payload,
            principal,
        ),
        MemberResponse,
    )


@router.patch(
    "/projects/{project_id}/members/{staff_id}",
    response_model=MemberResponse,
)
def update_member(
    project_id: UUID,
    staff_id: UUID,
    payload: MemberUpdate,
    response: Response,
    principal: Administrator,
):

    return write_operation(
        response,
        lambda session: team.update_member(
            session,
            project_id,
            staff_id,
            payload,
            principal,
        ),
        MemberResponse,
    )


@router.delete(
    "/projects/{project_id}/members/{staff_id}",
    status_code=204,
    response_class=Response,
)
def remove_member(
    project_id: UUID,
    staff_id: UUID,
    principal: Administrator,
):

    try:

        with Session(inquiries.engine) as session:

            with session.begin():

                team.remove_member(
                    session,
                    project_id,
                    staff_id,
                    principal,
                )

        return Response(
            status_code=204,
            headers={"Cache-Control": "no-store"},
        )

    except IntegrityError as error:

        raise conflict_error() from error

    except SQLAlchemyError as error:

        raise storage_error() from error


@router.get(
    "/projects/{project_id}/progress",
    response_model=ProjectProgress,
)
def project_progress(
    project_id: UUID,
    response: Response,
    principal: Principal,
):

    return read_operation(
        response,
        lambda session: team.build_project_progress(
            session,
            project_id,
            principal,
        ),
    )


@router.get(
    "/projects/{project_id}/activities",
    response_model=ActivityPage,
)
def project_activities(
    project_id: UUID,
    response: Response,
    principal: Principal,
    page: PageNumber = 1,
    page_size: PageSize = 25,
):

    def operation(session):

        require_project_read(
            session,
            project_id,
            principal,
        )

        return paginate(
            session,
            ProjectActivity,
            [ProjectActivity.project_id == project_id],
            page,
            page_size,
            ActivityResponse,
            ActivityPage,
        )

    return read_operation(response, operation)
