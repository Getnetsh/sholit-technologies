"""Protected project task and milestone endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    Response,
    Query,
)

from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app import inquiries

from app.pm import (
    storage_error,
    conflict_error,
    search_pattern,
    PageNumber,
    PageSize,
    SearchText,
)

from app.pm_security import (
    PMPrincipal,
    verified_pm_principal,
    require_project_read,
)

from app.pm_models import (
    ProjectTask,
    ProjectMilestone,
)

from app.pm_schemas import (
    TaskCreate,
    TaskUpdate,
    TaskProgressUpdate,
    TaskResponse,
    TaskPage,
    TaskStatus,
    Priority,
    MilestoneCreate,
    MilestoneUpdate,
    MilestoneResponse,
    MilestonePage,
    MilestoneStatus,
)

from app import pm_work_service as work


router = APIRouter(
    prefix="/api/v1/admin/pm/projects",
    tags=["project tasks and milestones"],
)

Principal = Annotated[
    PMPrincipal,
    Depends(verified_pm_principal),
]


def read_operation(response, operation):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            return operation(session)

    except SQLAlchemyError as error:

        raise storage_error() from error


def write_operation(response, operation, schema):

    response.headers["Cache-Control"] = "no-store"

    try:

        with Session(inquiries.engine) as session:

            with session.begin():

                result = schema.model_validate(
                    operation(session)
                )

            return result

    except IntegrityError as error:

        raise conflict_error() from error

    except SQLAlchemyError as error:

        raise storage_error() from error


def paginate(
    session,
    model,
    conditions,
    page,
    page_size,
    item_schema,
    page_schema,
):

    total = session.scalar(
        select(func.count())
        .select_from(model)
        .where(*conditions)
    ) or 0

    items = session.scalars(
        select(model)
        .where(*conditions)
        .order_by(
            model.created_at.desc(),
            model.id.desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return page_schema(
        items=[
            item_schema.model_validate(item)
            for item in items
        ],
        page=page,
        page_size=page_size,
        total=total,
        has_next_page=page * page_size < total,
    )


@router.get(
    "/{project_id}/tasks",
    response_model=TaskPage,
)
def list_tasks(
    project_id: UUID,
    response: Response,
    principal: Principal,
    status: TaskStatus | None = None,
    priority: Priority | None = None,
    assignee_id: UUID | None = None,
    milestone_id: UUID | None = None,
    search: SearchText = None,
    page: PageNumber = 1,
    page_size: PageSize = 25,
):

    def operation(session):

        require_project_read(
            session,
            project_id,
            principal,
        )

        conditions = [
            ProjectTask.project_id == project_id
        ]

        if status is not None:
            conditions.append(ProjectTask.status == status)

        if priority is not None:
            conditions.append(ProjectTask.priority == priority)

        if assignee_id is not None:
            conditions.append(
                ProjectTask.assignee_id == assignee_id
            )

        if milestone_id is not None:
            conditions.append(
                ProjectTask.milestone_id == milestone_id
            )

        if search and search.strip():
            conditions.append(
                ProjectTask.title.ilike(
                    search_pattern(search),
                    escape="!",
                )
            )

        return paginate(
            session,
            ProjectTask,
            conditions,
            page,
            page_size,
            TaskResponse,
            TaskPage,
        )

    return read_operation(response, operation)


@router.post(
    "/{project_id}/tasks",
    response_model=TaskResponse,
    status_code=201,
)
def create_task(
    project_id: UUID,
    payload: TaskCreate,
    response: Response,
    principal: Principal,
):

    return write_operation(
        response,
        lambda session: work.create_task(
            session,
            project_id,
            payload,
            principal,
        ),
        TaskResponse,
    )


@router.get(
    "/{project_id}/tasks/{task_id}",
    response_model=TaskResponse,
)
def get_task(
    project_id: UUID,
    task_id: UUID,
    response: Response,
    principal: Principal,
):

    def operation(session):

        require_project_read(
            session,
            project_id,
            principal,
        )

        return TaskResponse.model_validate(
            work.get_task(session, project_id, task_id)
        )

    return read_operation(response, operation)


@router.patch(
    "/{project_id}/tasks/{task_id}",
    response_model=TaskResponse,
)
def update_task(
    project_id: UUID,
    task_id: UUID,
    payload: TaskUpdate,
    response: Response,
    principal: Principal,
):

    return write_operation(
        response,
        lambda session: work.update_task(
            session,
            project_id,
            task_id,
            payload,
            principal,
        ),
        TaskResponse,
    )


@router.patch(
    "/{project_id}/tasks/{task_id}/progress",
    response_model=TaskResponse,
)
def update_task_progress(
    project_id: UUID,
    task_id: UUID,
    payload: TaskProgressUpdate,
    response: Response,
    principal: Principal,
):

    return write_operation(
        response,
        lambda session: work.update_task_progress(
            session,
            project_id,
            task_id,
            payload,
            principal,
        ),
        TaskResponse,
    )


@router.get(
    "/{project_id}/milestones",
    response_model=MilestonePage,
)
def list_milestones(
    project_id: UUID,
    response: Response,
    principal: Principal,
    status: MilestoneStatus | None = None,
    page: PageNumber = 1,
    page_size: PageSize = 25,
):

    def operation(session):

        require_project_read(
            session,
            project_id,
            principal,
        )

        conditions = [
            ProjectMilestone.project_id == project_id
        ]

        if status is not None:
            conditions.append(
                ProjectMilestone.status == status
            )

        return paginate(
            session,
            ProjectMilestone,
            conditions,
            page,
            page_size,
            MilestoneResponse,
            MilestonePage,
        )

    return read_operation(response, operation)


@router.post(
    "/{project_id}/milestones",
    response_model=MilestoneResponse,
    status_code=201,
)
def create_milestone(
    project_id: UUID,
    payload: MilestoneCreate,
    response: Response,
    principal: Principal,
):

    return write_operation(
        response,
        lambda session: work.create_milestone(
            session,
            project_id,
            payload,
            principal,
        ),
        MilestoneResponse,
    )


@router.get(
    "/{project_id}/milestones/{milestone_id}",
    response_model=MilestoneResponse,
)
def get_milestone(
    project_id: UUID,
    milestone_id: UUID,
    response: Response,
    principal: Principal,
):

    def operation(session):

        require_project_read(
            session,
            project_id,
            principal,
        )

        return MilestoneResponse.model_validate(
            work.get_milestone(
                session,
                project_id,
                milestone_id,
            )
        )

    return read_operation(response, operation)


@router.patch(
    "/{project_id}/milestones/{milestone_id}",
    response_model=MilestoneResponse,
)
def update_milestone(
    project_id: UUID,
    milestone_id: UUID,
    payload: MilestoneUpdate,
    response: Response,
    principal: Principal,
):

    return write_operation(
        response,
        lambda session: work.update_milestone(
            session,
            project_id,
            milestone_id,
            payload,
            principal,
        ),
        MilestoneResponse,
    )
