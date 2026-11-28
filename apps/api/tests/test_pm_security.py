from datetime import date
from uuid import uuid4

import pytest

from fastapi import HTTPException
from pydantic import ValidationError

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session

from app.inquiries import Base

from app.pm_models import (
    ManagedProject,
    ProjectMember,
    ProjectTask,
)

from app.pm_security import (
    PMPrincipal,
    verified_pm_principal,
    require_pm_admin,
    require_project_read,
    require_project_manage,
    require_task_update,
)

from app.pm_schemas import (
    ProjectCreate,
    ProjectUpdate,
    TaskCreate,
    TaskUpdate,
    TaskProgressUpdate,
    MemberCreate,
    LeadConversion,
    MilestoneUpdate,
)


@pytest.fixture
def database():

    engine = create_engine("sqlite://")

    @event.listens_for(engine, "connect")
    def foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)

    with Session(engine) as session:
        yield session

    engine.dispose()


def principal(role="employee"):

    return PMPrincipal(
        user_id=uuid4(),
        role=role,
    )


def project_for(session, user, role=None):

    project = ManagedProject(
        name="Permission test project",
        created_by=user.user_id,
    )

    session.add(project)
    session.flush()

    if role is not None:

        session.add(
            ProjectMember(
                project_id=project.id,
                staff_id=user.user_id,
                project_role=role,
                added_by=user.user_id,
            )
        )

        session.flush()

    return project


@pytest.mark.parametrize(
    "role",
    ["super_admin", "admin"],
)
def test_admin_global_project_access(database, role):

    user = principal(role)
    project = project_for(database, principal())

    assert require_pm_admin(user) == user

    assert require_project_manage(
        database,
        project.id,
        user,
    ).id == project.id


@pytest.mark.parametrize(
    "role",
    [
        "manager",
        "developer",
        "designer",
        "tester",
        "member",
        "viewer",
    ],
)
def test_project_member_read(database, role):

    user = principal()
    project = project_for(database, user, role)

    assert require_project_read(
        database,
        project.id,
        user,
    ).id == project.id


def test_nonmember_cannot_read(database):

    project = project_for(database, principal())

    with pytest.raises(HTTPException) as error:

        require_project_read(
            database,
            project.id,
            principal(),
        )

    assert error.value.status_code == 404


def test_manager_can_manage_project(database):

    user = principal()

    project = project_for(
        database,
        user,
        "manager",
    )

    assert require_project_manage(
        database,
        project.id,
        user,
    ).id == project.id


@pytest.mark.parametrize(
    "role",
    [
        "developer",
        "designer",
        "tester",
        "member",
        "viewer",
    ],
)
def test_nonmanager_cannot_manage(database, role):

    user = principal()
    project = project_for(database, user, role)

    with pytest.raises(HTTPException) as error:

        require_project_manage(
            database,
            project.id,
            user,
        )

    assert error.value.status_code == 403


@pytest.mark.parametrize(
    "role",
    ["developer", "designer", "tester", "member"],
)
def test_member_can_update_own_task(database, role):

    user = principal()
    project = project_for(database, user, role)

    task = ProjectTask(
        project_id=project.id,
        title="Assigned task",
        assignee_id=user.user_id,
        created_by=user.user_id,
    )

    database.add(task)
    database.flush()

    assert require_task_update(
        database,
        project.id,
        task.id,
        user,
    ).id == task.id


def test_member_cannot_update_unassigned_task(database):

    user = principal()
    project = project_for(database, user, "developer")

    task = ProjectTask(
        project_id=project.id,
        title="Unassigned task",
        created_by=user.user_id,
    )

    database.add(task)
    database.flush()

    with pytest.raises(HTTPException) as error:

        require_task_update(
            database,
            project.id,
            task.id,
            user,
        )

    assert error.value.status_code == 403


def test_viewer_cannot_update_assigned_task(database):

    user = principal()
    project = project_for(database, user, "viewer")

    task = ProjectTask(
        project_id=project.id,
        title="Viewer task",
        assignee_id=user.user_id,
        created_by=user.user_id,
    )

    database.add(task)
    database.flush()

    with pytest.raises(HTTPException) as error:

        require_task_update(
            database,
            project.id,
            task.id,
            user,
        )

    assert error.value.status_code == 403


def test_cross_project_task_rejected(database):

    user = principal("admin")

    first = project_for(database, user)
    second = project_for(database, user)

    task = ProjectTask(
        project_id=first.id,
        title="First project task",
        created_by=user.user_id,
    )

    database.add(task)
    database.flush()

    with pytest.raises(HTTPException) as error:

        require_task_update(
            database,
            second.id,
            task.id,
            user,
        )

    assert error.value.status_code == 404


@pytest.mark.parametrize(
    "role",
    [
        "customer",
        "content_editor",
        "hr_manager",
        "unknown",
        None,
    ],
)
def test_restricted_global_roles(monkeypatch, role):

    monkeypatch.setattr(
        "app.pm_security.verified_user",
        lambda credentials: {
            "id": str(uuid4()),
            "app_metadata": {
                "sholit_role": role,
            },
            "user_metadata": {
                "sholit_role": "super_admin",
            },
        },
    )

    with pytest.raises(HTTPException) as error:

        verified_pm_principal(None)

    assert error.value.status_code == 403


def test_verified_employee_identity(monkeypatch):

    identity = uuid4()

    monkeypatch.setattr(
        "app.pm_security.verified_user",
        lambda credentials: {
            "id": str(identity),
            "app_metadata": {
                "sholit_role": "employee",
            },
        },
    )

    result = verified_pm_principal(None)

    assert result.user_id == identity
    assert result.role == "employee"


def test_invalid_staff_identity(monkeypatch):

    monkeypatch.setattr(
        "app.pm_security.verified_user",
        lambda credentials: {
            "id": "invalid",
            "app_metadata": {
                "sholit_role": "admin",
            },
        },
    )

    with pytest.raises(HTTPException) as error:

        verified_pm_principal(None)

    assert error.value.status_code == 503


def test_project_create_defaults():

    project = ProjectCreate(name="  Software project  ")

    assert project.name == "Software project"
    assert project.priority == "medium"


def test_project_invalid_dates():

    with pytest.raises(ValidationError):

        ProjectCreate(
            name="Project",
            start_date=date(2026, 12, 10),
            due_date=date(2026, 12, 1),
        )


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"name": None},
        {"status": None},
        {"status": "invalid"},
        {"priority": None},
        {"created_by": str(uuid4())},
    ],
)
def test_invalid_project_updates(payload):

    with pytest.raises(ValidationError):

        ProjectUpdate.model_validate(payload)


def test_clear_project_deadline():

    update = ProjectUpdate(due_date=None)

    assert update.model_dump(
        exclude_unset=True,
    ) == {"due_date": None}


@pytest.mark.parametrize(
    "value",
    [-1, True, 2.5, "60", 10000001],
)
def test_invalid_task_estimate(value):

    with pytest.raises(ValidationError):

        TaskCreate(
            title="Task",
            estimated_minutes=value,
        )


def test_valid_task_estimate():

    task = TaskCreate(
        title="Task",
        estimated_minutes=60,
    )

    assert task.estimated_minutes == 60


def test_task_actor_spoofing_rejected():

    with pytest.raises(ValidationError):

        TaskCreate.model_validate({
            "title": "Task",
            "created_by": str(uuid4()),
        })


def test_invalid_member_role():

    with pytest.raises(ValidationError):

        MemberCreate(
            staff_id=uuid4(),
            project_role="super_admin",
        )


def test_lead_conversion_cannot_override_customer():

    with pytest.raises(ValidationError):

        LeadConversion.model_validate({
            "lead_id": str(uuid4()),
            "customer_id": str(uuid4()),
        })


def test_task_progress_cannot_change_assignee():

    with pytest.raises(ValidationError):

        TaskProgressUpdate.model_validate({
            "status": "done",
            "assignee_id": str(uuid4()),
        })


def test_empty_task_update_rejected():

    with pytest.raises(ValidationError):

        TaskUpdate()


def test_empty_milestone_update_rejected():

    with pytest.raises(ValidationError):

        MilestoneUpdate()
