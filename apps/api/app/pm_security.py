"""Project management authorization."""

from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from pydantic import BaseModel, ConfigDict

from sqlalchemy.orm import Session

from app.admin import bearer, verified_user
from app.pm_models import ManagedProject, ProjectMember, ProjectTask
from app.audit_security import record_denied_access


PM_ADMIN_ROLES = frozenset({
    "super_admin",
    "admin",
})

PM_STAFF_ROLES = frozenset({
    "super_admin",
    "admin",
    "support_manager",
    "employee",
})

PM_TASK_WRITE_ROLES = frozenset({
    "manager",
    "developer",
    "designer",
    "tester",
    "member",
})


class PMPrincipal(BaseModel):

    model_config = ConfigDict(frozen=True)

    user_id: UUID
    role: str


def verified_pm_principal(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer),
    ],
) -> PMPrincipal:

    user = verified_user(credentials)

    metadata = user.get("app_metadata")

    role = (
        metadata.get("sholit_role")
        if isinstance(metadata, dict)
        else None
    )

    if (
        not isinstance(role, str)
        or role not in PM_STAFF_ROLES
    ):
        raise HTTPException(
            status_code=403,
            detail="Project management access denied.",
        )

    try:
        user_id = UUID(str(user.get("id")))
    except (ValueError, TypeError, AttributeError):
        raise HTTPException(
            status_code=503,
            detail="Staff identity unavailable.",
        )

    return PMPrincipal(
        user_id=user_id,
        role=role,
    )


def is_pm_admin(principal: PMPrincipal) -> bool:

    return principal.role in PM_ADMIN_ROLES


def require_pm_admin(
    principal: Annotated[
        PMPrincipal,
        Depends(verified_pm_principal),
    ],
) -> PMPrincipal:

    if not is_pm_admin(principal):
        record_denied_access()

        raise HTTPException(
            status_code=403,
            detail="Administrator access required.",
        )

    return principal


def get_project_membership(
    session: Session,
    project_id: UUID,
    principal: PMPrincipal,
) -> ProjectMember | None:

    return session.get(
        ProjectMember,
        (project_id, principal.user_id),
    )


def require_project_read(
    session: Session,
    project_id: UUID,
    principal: PMPrincipal,
) -> ManagedProject:

    if principal.role not in PM_STAFF_ROLES:
        raise HTTPException(
            status_code=403,
            detail="Project management access denied.",
        )

    if not is_pm_admin(principal):

        membership = get_project_membership(
            session,
            project_id,
            principal,
        )

        if membership is None:
            raise HTTPException(
                status_code=404,
                detail="Project not found.",
            )

    project = session.get(
        ManagedProject,
        project_id,
    )

    if project is None:

        raise HTTPException(
            status_code=404,
            detail="Project not found.",
        )

    return project


def require_project_manage(
    session: Session,
    project_id: UUID,
    principal: PMPrincipal,
) -> ManagedProject:

    project = require_project_read(
        session,
        project_id,
        principal,
    )

    if is_pm_admin(principal):
        return project

    membership = get_project_membership(
        session,
        project_id,
        principal,
    )

    if (
        membership is None
        or membership.project_role != "manager"
    ):
        raise HTTPException(
            status_code=403,
            detail="Project manager access required.",
        )

    return project


def require_task_update(
    session: Session,
    project_id: UUID,
    task_id: UUID,
    principal: PMPrincipal,
) -> ProjectTask:

    require_project_read(
        session,
        project_id,
        principal,
    )

    task = session.get(
        ProjectTask,
        task_id,
    )

    if (
        task is None
        or task.project_id != project_id
    ):

        raise HTTPException(
            status_code=404,
            detail="Task not found.",
        )

    if is_pm_admin(principal):
        return task

    membership = get_project_membership(
        session,
        project_id,
        principal,
    )

    if membership is None:
        raise HTTPException(
            status_code=403,
            detail="Task update denied.",
        )

    if membership.project_role == "manager":
        return task

    if (
        membership.project_role in PM_TASK_WRITE_ROLES
        and task.assignee_id == principal.user_id
    ):
        return task

    raise HTTPException(
        status_code=403,
        detail="Task update denied.",
    )
