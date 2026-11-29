"""Project team operations and progress calculations."""

from datetime import datetime, timezone

from fastapi import HTTPException

from sqlalchemy import select, func, case

from app.pm_models import (
    ProjectMember,
    ProjectTask,
)

from app.pm_security import require_project_read

from app.pm_service import (
    require_admin,
    record_activity,
)

from app.pm_work_service import (
    lock_project,
    touch_project,
)

from app.pm_staff import eligible_pm_staff

from app.pm_schemas import ProjectProgress
from app.audit_service import record_event


def get_member(session, project_id, staff_id):

    member = session.get(
        ProjectMember,
        (project_id, staff_id),
    )

    if member is None:

        raise HTTPException(
            404,
            "Project member not found.",
        )

    return member


def ensure_other_manager(session, member):

    if member.project_role != "manager":
        return

    total = session.scalar(
        select(func.count())
        .select_from(ProjectMember)
        .where(
            ProjectMember.project_id == member.project_id,
            ProjectMember.project_role == "manager",
            ProjectMember.staff_id != member.staff_id,
        )
    )

    if not total:

        raise HTTPException(
            409,
            "A project must retain at least one manager.",
        )


def count_assigned_tasks(session, project_id, staff_id):

    return session.scalar(
        select(func.count())
        .select_from(ProjectTask)
        .where(
            ProjectTask.project_id == project_id,
            ProjectTask.assignee_id == staff_id,
        )
    ) or 0


def add_member(
    session,
    project_id,
    payload,
    principal,
):

    require_admin(principal)

    project = lock_project(
        session,
        project_id,
        principal,
    )

    if session.get(
        ProjectMember,
        (project_id, payload.staff_id),
    ) is not None:

        raise HTTPException(
            409,
            "Staff member already belongs to this project.",
        )

    if not eligible_pm_staff(
        session,
        payload.staff_id,
    ):

        raise HTTPException(
            422,
            "Selected staff member is not eligible.",
        )

    member = ProjectMember(
        project_id=project_id,
        staff_id=payload.staff_id,
        project_role=payload.project_role,
        added_by=principal.user_id,
    )

    session.add(member)
    session.flush()

    record_activity(
        session,
        project,
        principal,
        "member_added",
        f"Project member added as {member.project_role}.",
    )

    record_event(
        session,
        category='projects',
        action='assigned',
        entity_type='project_member',
        entity_id=project.id,
        principal=principal,
    )
    touch_project(project)
    session.flush()

    return member


def update_member(
    session,
    project_id,
    staff_id,
    payload,
    principal,
):

    require_admin(principal)

    project = lock_project(
        session,
        project_id,
        principal,
    )

    member = get_member(
        session,
        project_id,
        staff_id,
    )

    previous = member.project_role
    target = payload.project_role

    if previous == target:
        return member

    if not eligible_pm_staff(session, staff_id):

        raise HTTPException(
            422,
            "Selected staff member is not eligible.",
        )

    if target != "manager":
        ensure_other_manager(session, member)

    if (
        target == "viewer"
        and count_assigned_tasks(
            session,
            project_id,
            staff_id,
        )
    ):

        raise HTTPException(
            409,
            "Reassign existing tasks before making this member a viewer.",
        )

    member.project_role = target

    record_activity(
        session,
        project,
        principal,
        "member_role_changed",
        f"Project member role: {previous} -> {target}.",
    )

    record_event(
        session,
        category='projects',
        action='role_changed',
        entity_type='project_member',
        entity_id=project.id,
        principal=principal,
    )
    touch_project(project)
    session.flush()

    return member


def remove_member(
    session,
    project_id,
    staff_id,
    principal,
):

    require_admin(principal)

    project = lock_project(
        session,
        project_id,
        principal,
    )

    member = get_member(
        session,
        project_id,
        staff_id,
    )

    ensure_other_manager(session, member)

    if count_assigned_tasks(
        session,
        project_id,
        staff_id,
    ):

        raise HTTPException(
            409,
            "Reassign existing tasks before removing this member.",
        )

    session.delete(member)

    record_activity(
        session,
        project,
        principal,
        "member_removed",
        "Project membership removed.",
    )

    record_event(
        session,
        category='projects',
        action='unassigned',
        entity_type='project_member',
        entity_id=project.id,
        principal=principal,
    )
    touch_project(project)
    session.flush()


def build_project_progress(
    session,
    project_id,
    principal,
):

    require_project_read(
        session,
        project_id,
        principal,
    )

    today = datetime.now(timezone.utc).date()

    totals = session.execute(
        select(
            func.count(ProjectTask.id),
            func.coalesce(
                func.sum(
                    case(
                        (ProjectTask.status == "done", 1),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (ProjectTask.status == "cancelled", 1),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (
                                ProjectTask.due_date < today
                            ) & (
                                ProjectTask.status.not_in(
                                    ["done", "cancelled"]
                                )
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ),
        ).where(
            ProjectTask.project_id == project_id
        )
    ).one()

    total, completed, cancelled, overdue = (
        int(value) for value in totals
    )

    effective_total = total - cancelled

    rate = (
        round(completed / effective_total * 100, 2)
        if effective_total
        else 0.0
    )

    return ProjectProgress(
        total_tasks=total,
        completed_tasks=completed,
        cancelled_tasks=cancelled,
        overdue_tasks=overdue,
        completion_rate=rate,
    )
