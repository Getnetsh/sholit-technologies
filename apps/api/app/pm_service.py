"""Transactional project management business logic."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crm_models import Customer, Lead

from app.pm_models import (
    ManagedProject,
    ProjectMember,
    ProjectActivity,
)

from app.pm_security import (
    PMPrincipal,
    is_pm_admin,
    require_project_manage,
)

from app.pm_schemas import (
    ProjectCreate,
    ProjectUpdate,
    LeadConversion,
)
from app.audit_service import record_event


PROJECT_TRANSITIONS = {
    "planning": {
        "in_progress",
        "on_hold",
        "cancelled",
    },
    "in_progress": {
        "on_hold",
        "under_review",
        "cancelled",
    },
    "on_hold": {
        "planning",
        "in_progress",
        "cancelled",
    },
    "under_review": {
        "in_progress",
        "completed",
        "cancelled",
    },
    "completed": set(),
    "cancelled": set(),
}


def require_admin(principal: PMPrincipal):

    if not is_pm_admin(principal):

        raise HTTPException(
            status_code=403,
            detail="Administrator access required.",
        )


def record_activity(
    session: Session,
    project: ManagedProject,
    principal: PMPrincipal,
    activity_type: str,
    description: str,
):

    session.add(
        ProjectActivity(
            project_id=project.id,
            actor_id=principal.user_id,
            activity_type=activity_type,
            description=description,
        )
    )


def add_creator_membership(
    session: Session,
    project: ManagedProject,
    principal: PMPrincipal,
):

    session.add(
        ProjectMember(
            project_id=project.id,
            staff_id=principal.user_id,
            project_role="manager",
            added_by=principal.user_id,
        )
    )


def create_project(
    session: Session,
    payload: ProjectCreate,
    principal: PMPrincipal,
) -> ManagedProject:

    require_admin(principal)

    if payload.customer_id is not None:

        customer = session.get(
            Customer,
            payload.customer_id,
        )

        if customer is None:

            raise HTTPException(
                status_code=404,
                detail="Customer not found.",
            )

    project = ManagedProject(
        **payload.model_dump(),
        created_by=principal.user_id,
        status="planning",
    )

    session.add(project)
    session.flush()

    add_creator_membership(
        session,
        project,
        principal,
    )

    record_activity(
        session,
        project,
        principal,
        "created",
        "Project created manually.",
    )

    session.flush()

    record_event(
        session,
        category='projects',
        action='created',
        entity_type='project',
        entity_id=project.id,
        principal=principal,
    )
    session.flush()
    return project


def convert_lead(
    session: Session,
    payload: LeadConversion,
    principal: PMPrincipal,
) -> ManagedProject:

    require_admin(principal)

    lead = session.scalar(
        select(Lead)
        .where(Lead.id == payload.lead_id)
        .with_for_update()
    )

    if lead is None:

        raise HTTPException(
            status_code=404,
            detail="CRM opportunity not found.",
        )

    existing = session.scalar(
        select(ManagedProject.id)
        .where(ManagedProject.lead_id == lead.id)
    )

    if existing is not None:

        raise HTTPException(
            status_code=409,
            detail="CRM opportunity already converted.",
        )

    if lead.status != "won":

        raise HTTPException(
            status_code=409,
            detail="Only won opportunities can become projects.",
        )

    project = ManagedProject(
        lead_id=lead.id,
        customer_id=lead.customer_id,
        name=payload.name or lead.title,
        description=payload.description,
        priority=lead.priority,
        status="planning",
        start_date=payload.start_date,
        due_date=payload.due_date,
        created_by=principal.user_id,
    )

    session.add(project)
    session.flush()

    add_creator_membership(
        session,
        project,
        principal,
    )

    record_activity(
        session,
        project,
        principal,
        "lead_converted",
        "Project created from a won CRM opportunity.",
    )

    session.flush()

    record_event(
        session,
        category='projects',
        action='converted',
        entity_type='project',
        entity_id=project.id,
        principal=principal,
    )
    session.flush()
    return project


def update_project(
    session: Session,
    project_id: UUID,
    payload: ProjectUpdate,
    principal: PMPrincipal,
) -> ManagedProject:

    # Authorization before obtaining a write lock.

    require_project_manage(
        session,
        project_id,
        principal,
    )

    project = session.scalar(
        select(ManagedProject)
        .where(ManagedProject.id == project_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )

    if project is None:

        raise HTTPException(
            status_code=404,
            detail="Project not found.",
        )

    # Recheck access after acquiring the project lock.

    session.expire_all()

    require_project_manage(
        session,
        project_id,
        principal,
    )

    changes = payload.model_dump(
        exclude_unset=True,
    )

    start = changes.get(
        "start_date",
        project.start_date,
    )

    due = changes.get(
        "due_date",
        project.due_date,
    )

    if (
        start is not None
        and due is not None
        and due < start
    ):

        raise HTTPException(
            status_code=422,
            detail="Due date cannot precede start date.",
        )

    target = changes.get(
        "status",
        project.status,
    )

    if target != project.status:

        reopening = (
            project.status in {"completed", "cancelled"}
            and target == "planning"
            and is_pm_admin(principal)
        )

        if (
            target not in PROJECT_TRANSITIONS[
                project.status
            ]
            and not reopening
        ):

            raise HTTPException(
                status_code=409,
                detail="Invalid project status transition.",
            )

    if target == "completed" and target != project.status:

        from sqlalchemy import func
        from app.pm_models import ProjectTask, ProjectMilestone

        unfinished_tasks = session.scalar(
            select(func.count())
            .select_from(ProjectTask)
            .where(
                ProjectTask.project_id == project.id,
                ProjectTask.status.not_in(
                    ["done", "cancelled"]
                ),
            )
        )

        unfinished_milestones = session.scalar(
            select(func.count())
            .select_from(ProjectMilestone)
            .where(
                ProjectMilestone.project_id == project.id,
                ProjectMilestone.status.not_in(
                    ["completed", "cancelled"]
                ),
            )
        )

        if unfinished_tasks or unfinished_milestones:

            raise HTTPException(
                status_code=409,
                detail="Resolve unfinished project work first.",
            )

    changed = False

    for field, value in changes.items():

        previous = getattr(project, field)

        if previous == value:
            continue

        setattr(project, field, value)

        record_event(
            session,
            category='projects',
            action='status_changed' if field == 'status' else 'updated',
            entity_type='project',
            entity_id=project.id,
            principal=principal,
        )
        changed = True

        # Do not duplicate free-text customer or project
        # descriptions into the activity history.

        if field in {"status", "priority", "start_date", "due_date"}:

            description = (
                f"{field}: {previous} -> {value}"
            )

        else:

            description = f"Project {field} updated."

        record_activity(
            session,
            project,
            principal,
            f"{field}_changed",
            description,
        )

    if changed:

        project.updated_at = datetime.now(timezone.utc)

    session.flush()

    return project
