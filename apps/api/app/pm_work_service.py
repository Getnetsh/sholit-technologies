"""Transactional task and milestone business rules."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException

from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.pm_models import (
    ManagedProject,
    ProjectTask,
    ProjectMilestone,
    ProjectMember,
)

from app.pm_security import (
    PMPrincipal,
    require_project_read,
    require_project_manage,
    require_task_update,
    get_project_membership,
    is_pm_admin,
)

from app.pm_service import record_activity

from app.pm_schemas import (
    TaskCreate,
    TaskUpdate,
    TaskProgressUpdate,
    MilestoneCreate,
    MilestoneUpdate,
)
from app.audit_service import record_event


TASK_TRANSITIONS = {
    "todo": {"in_progress", "blocked", "cancelled"},
    "in_progress": {"in_review", "blocked", "cancelled"},
    "in_review": {"in_progress", "done", "cancelled"},
    "blocked": {"todo", "in_progress", "cancelled"},
    "done": set(),
    "cancelled": set(),
}

MILESTONE_TRANSITIONS = {
    "pending": {"in_progress", "cancelled"},
    "in_progress": {"completed", "cancelled"},
    "completed": set(),
    "cancelled": set(),
}


def lock_project(
    session: Session,
    project_id: UUID,
    principal: PMPrincipal,
    manage: bool = True,
):

    authorize = (
        require_project_manage
        if manage
        else require_project_read
    )

    authorize(session, project_id, principal)

    project = session.scalar(
        select(ManagedProject)
        .where(ManagedProject.id == project_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )

    if project is None:
        raise HTTPException(404, "Project not found.")

    session.expire_all()

    authorize(session, project_id, principal)

    if project.status in {"completed", "cancelled"}:
        raise HTTPException(
            409,
            "Closed projects cannot be modified.",
        )

    return project


def get_task(session, project_id, task_id):

    task = session.scalar(
        select(ProjectTask).where(
            ProjectTask.id == task_id,
            ProjectTask.project_id == project_id,
        )
    )

    if task is None:
        raise HTTPException(404, "Task not found.")

    return task


def get_milestone(session, project_id, milestone_id):

    milestone = session.scalar(
        select(ProjectMilestone).where(
            ProjectMilestone.id == milestone_id,
            ProjectMilestone.project_id == project_id,
        )
    )

    if milestone is None:
        raise HTTPException(404, "Milestone not found.")

    return milestone


def validate_dates(start, due):

    if (
        start is not None
        and due is not None
        and due < start
    ):
        raise HTTPException(
            422,
            "Due date cannot precede start date.",
        )


def validate_task_links(
    session,
    project_id,
    milestone_id,
    assignee_id,
    task_status,
):

    if milestone_id is not None:

        milestone = get_milestone(
            session,
            project_id,
            milestone_id,
        )

        if (
            milestone.status in {"completed", "cancelled"}
            and task_status not in {"done", "cancelled"}
        ):
            raise HTTPException(
                409,
                "Active tasks require an active milestone.",
            )

    if assignee_id is not None:

        member = session.get(
            ProjectMember,
            (project_id, assignee_id),
        )

        if member is None or member.project_role == "viewer":
            raise HTTPException(
                422,
                "Assignee must be a writable project member.",
            )


def validate_transition(
    current,
    target,
    transitions,
    can_reopen=False,
    initial=None,
):

    if current == target:
        return

    if target in transitions[current]:
        return

    if (
        can_reopen
        and not transitions[current]
        and target == initial
    ):
        return

    raise HTTPException(
        409,
        "Invalid status transition.",
    )


def touch_project(project):

    project.updated_at = datetime.now(timezone.utc)


def create_task(
    session,
    project_id,
    payload: TaskCreate,
    principal,
):

    project = lock_project(
        session,
        project_id,
        principal,
    )

    validate_task_links(
        session,
        project.id,
        payload.milestone_id,
        payload.assignee_id,
        "todo",
    )

    task = ProjectTask(
        **payload.model_dump(),
        project_id=project.id,
        created_by=principal.user_id,
        status="todo",
    )

    session.add(task)
    session.flush()

    record_activity(
        session,
        project,
        principal,
        "task_created",
        f"Task {task.id} created.",
    )

    touch_project(project)
    session.flush()

    record_event(
        session,
        category='projects',
        action='created',
        entity_type='task',
        entity_id=task.id,
        principal=principal,
    )
    session.flush()
    return task


def update_task(
    session,
    project_id,
    task_id,
    payload: TaskUpdate,
    principal,
):

    project = lock_project(
        session,
        project_id,
        principal,
    )

    task = get_task(
        session,
        project_id,
        task_id,
    )

    changes = payload.model_dump(
        exclude_unset=True,
    )

    start = changes.get("start_date", task.start_date)
    due = changes.get("due_date", task.due_date)

    validate_dates(start, due)

    target = changes.get("status", task.status)

    validate_transition(
        task.status,
        target,
        TASK_TRANSITIONS,
        can_reopen=is_pm_admin(principal),
        initial="todo",
    )

    validate_task_links(
        session,
        project_id,
        changes.get("milestone_id", task.milestone_id),
        changes.get("assignee_id", task.assignee_id),
        target,
    )

    changed = False

    for field, value in changes.items():

        previous = getattr(task, field)

        if previous == value:
            continue

        setattr(task, field, value)
        record_event(
            session,
            category='projects',
            action='status_changed' if field == 'status' else 'updated',
            entity_type='task',
            entity_id=task.id,
            principal=principal,
        )
        changed = True

        description = f"Task {task.id}: {field} updated."

        if field == "status":
            description = (
                f"Task {task.id}: {previous} -> {value}"
            )

        record_activity(
            session,
            project,
            principal,
            "task_updated",
            description,
        )

    if changed:
        task.updated_at = datetime.now(timezone.utc)
        touch_project(project)

    session.flush()

    return task


def update_task_progress(
    session,
    project_id,
    task_id,
    payload: TaskProgressUpdate,
    principal,
):

    project = lock_project(
        session,
        project_id,
        principal,
        manage=False,
    )

    task = require_task_update(
        session,
        project_id,
        task_id,
        principal,
    )

    membership = get_project_membership(
        session,
        project_id,
        principal,
    )

    manager = (
        is_pm_admin(principal)
        or (
            membership is not None
            and membership.project_role == "manager"
        )
    )

    target = payload.status

    if not manager and target in {"done", "cancelled"}:
        raise HTTPException(
            403,
            "Task approval or cancellation requires a manager.",
        )

    validate_transition(
        task.status,
        target,
        TASK_TRANSITIONS,
        can_reopen=is_pm_admin(principal),
        initial="todo",
    )

    validate_task_links(
        session,
        project_id,
        task.milestone_id,
        task.assignee_id,
        target,
    )

    if target != task.status:

        previous = task.status

        task.status = target
        record_event(
            session,
            category='projects',
            action='status_changed',
            entity_type='task',
            entity_id=task.id,
            principal=principal,
        )

        task.updated_at = datetime.now(timezone.utc)

        record_activity(
            session,
            project,
            principal,
            "task_status_changed",
            f"Task {task.id}: {previous} -> {target}",
        )

        touch_project(project)

    session.flush()

    return task


def create_milestone(
    session,
    project_id,
    payload: MilestoneCreate,
    principal,
):

    project = lock_project(
        session,
        project_id,
        principal,
    )

    milestone = ProjectMilestone(
        **payload.model_dump(),
        project_id=project.id,
        status="pending",
    )

    session.add(milestone)
    session.flush()

    record_activity(
        session,
        project,
        principal,
        "milestone_created",
        f"Milestone {milestone.id} created.",
    )

    touch_project(project)
    session.flush()

    record_event(
        session,
        category='projects',
        action='created',
        entity_type='milestone',
        entity_id=milestone.id,
        principal=principal,
    )
    session.flush()
    return milestone


def update_milestone(
    session,
    project_id,
    milestone_id,
    payload: MilestoneUpdate,
    principal,
):

    project = lock_project(
        session,
        project_id,
        principal,
    )

    milestone = get_milestone(
        session,
        project_id,
        milestone_id,
    )

    changes = payload.model_dump(
        exclude_unset=True,
    )

    target = changes.get("status", milestone.status)

    validate_transition(
        milestone.status,
        target,
        MILESTONE_TRANSITIONS,
        can_reopen=is_pm_admin(principal),
        initial="pending",
    )

    if (
        target in {"completed", "cancelled"}
        and target != milestone.status
    ):

        unfinished = session.scalar(
            select(func.count())
            .select_from(ProjectTask)
            .where(
                ProjectTask.project_id == project_id,
                ProjectTask.milestone_id == milestone_id,
                ProjectTask.status.not_in(
                    ["done", "cancelled"]
                ),
            )
        )

        if unfinished:

            raise HTTPException(
                409,
                "Resolve unfinished milestone tasks first.",
            )

    changed = False

    for field, value in changes.items():

        previous = getattr(milestone, field)

        if previous == value:
            continue

        setattr(milestone, field, value)
        record_event(
            session,
            category='projects',
            action='status_changed' if field == 'status' else 'updated',
            entity_type='milestone',
            entity_id=milestone.id,
            principal=principal,
        )
        changed = True

        description = (
            f"Milestone {milestone.id}: {field} updated."
        )

        if field == "status":
            description = (
                f"Milestone {milestone.id}: "
                f"{previous} -> {value}"
            )

        record_activity(
            session,
            project,
            principal,
            "milestone_updated",
            description,
        )

    if changed:
        milestone.updated_at = datetime.now(timezone.utc)
        touch_project(project)

    session.flush()

    return milestone
