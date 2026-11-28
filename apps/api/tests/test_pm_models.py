from datetime import date
from uuid import uuid4

import pytest

from sqlalchemy import create_engine, event
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.inquiries import Base
from app.crm_models import Customer, Lead

from app.pm_models import (
    ManagedProject,
    ProjectMilestone,
    ProjectMember,
    ProjectTask,
    ProjectActivity,
)


@pytest.fixture
def database():

    engine = create_engine("sqlite://")

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)

    with Session(engine) as session:
        yield session

    engine.dispose()


def make_project(session, **changes):

    values = {
        "name": "Test software project",
        "created_by": uuid4(),
    }

    values.update(changes)

    project = ManagedProject(**values)

    session.add(project)
    session.flush()

    return project


def make_task(session, project_id, **changes):

    values = {
        "project_id": project_id,
        "title": "Implement API",
        "created_by": uuid4(),
    }

    values.update(changes)

    task = ProjectTask(**values)

    session.add(task)
    session.flush()

    return task


def test_project_default_values(database):

    project = make_project(database)

    assert project.id is not None
    assert project.status == "planning"
    assert project.priority == "medium"
    assert project.created_at is not None


def test_manual_project_without_crm_link(database):

    project = make_project(database)

    assert project.lead_id is None
    assert project.customer_id is None


def test_project_links_to_crm_lead(database):

    customer = Customer(
        name="Test customer",
        email="customer@example.com",
    )

    database.add(customer)
    database.flush()

    lead = Lead(
        title="Software opportunity",
        customer_id=customer.id,
        status="won",
    )

    database.add(lead)
    database.flush()

    project = make_project(
        database,
        lead_id=lead.id,
        customer_id=customer.id,
    )

    assert project.lead_id == lead.id
    assert project.customer_id == customer.id


def test_duplicate_lead_conversion_rejected(database):

    lead = Lead(
        title="Won opportunity",
        status="won",
    )

    database.add(lead)
    database.flush()

    make_project(database, lead_id=lead.id)

    with pytest.raises(IntegrityError):
        make_project(database, lead_id=lead.id)


@pytest.mark.parametrize(
    "changes",
    [
        {"status": "invalid"},
        {"priority": "invalid"},
        {"lead_id": uuid4()},
        {"customer_id": uuid4()},
        {
            "start_date": date(2026, 12, 10),
            "due_date": date(2026, 12, 1),
        },
    ],
)
def test_invalid_project_rejected(database, changes):

    with pytest.raises(IntegrityError):
        make_project(database, **changes)


def test_task_defaults(database):

    project = make_project(database)

    task = make_task(database, project.id)

    assert task.status == "todo"
    assert task.priority == "medium"
    assert task.assignee_id is None
    assert task.milestone_id is None


@pytest.mark.parametrize(
    "changes",
    [
        {"status": "invalid"},
        {"priority": "invalid"},
        {"estimated_minutes": -1},
        {"assignee_id": uuid4()},
        {"milestone_id": uuid4()},
        {
            "start_date": date(2026, 12, 10),
            "due_date": date(2026, 12, 1),
        },
    ],
)
def test_invalid_task_rejected(database, changes):

    project = make_project(database)

    with pytest.raises(IntegrityError):
        make_task(database, project.id, **changes)


def test_nonexistent_project_task_rejected(database):

    with pytest.raises(IntegrityError):
        make_task(database, uuid4())


def test_task_milestone_same_project(database):

    project = make_project(database)

    milestone = ProjectMilestone(
        project_id=project.id,
        title="First delivery",
    )

    database.add(milestone)
    database.flush()

    task = make_task(
        database,
        project.id,
        milestone_id=milestone.id,
    )

    assert task.milestone_id == milestone.id


def test_cross_project_milestone_rejected(database):

    first = make_project(database)
    second = make_project(database)

    milestone = ProjectMilestone(
        project_id=first.id,
        title="First project milestone",
    )

    database.add(milestone)
    database.flush()

    with pytest.raises(IntegrityError):
        make_task(
            database,
            second.id,
            milestone_id=milestone.id,
        )


def test_project_member_assignment(database):

    project = make_project(database)

    staff_id = uuid4()

    member = ProjectMember(
        project_id=project.id,
        staff_id=staff_id,
        project_role="developer",
        added_by=project.created_by,
    )

    database.add(member)
    database.flush()

    task = make_task(
        database,
        project.id,
        assignee_id=staff_id,
    )

    assert task.assignee_id == staff_id


def test_cross_project_staff_assignment_rejected(database):

    first = make_project(database)
    second = make_project(database)

    staff_id = uuid4()

    database.add(
        ProjectMember(
            project_id=first.id,
            staff_id=staff_id,
            added_by=first.created_by,
        )
    )

    database.flush()

    with pytest.raises(IntegrityError):
        make_task(
            database,
            second.id,
            assignee_id=staff_id,
        )


def test_duplicate_membership_rejected(database):

    project = make_project(database)

    staff_id = uuid4()

    database.add(
        ProjectMember(
            project_id=project.id,
            staff_id=staff_id,
            added_by=project.created_by,
        )
    )

    database.flush()

    database.add(
        ProjectMember(
            project_id=project.id,
            staff_id=staff_id,
            added_by=project.created_by,
        )
    )

    with pytest.raises(IntegrityError):
        database.flush()


def test_invalid_member_role_rejected(database):

    project = make_project(database)

    database.add(
        ProjectMember(
            project_id=project.id,
            staff_id=uuid4(),
            project_role="invalid",
            added_by=project.created_by,
        )
    )

    with pytest.raises(IntegrityError):
        database.flush()


def test_invalid_milestone_status_rejected(database):

    project = make_project(database)

    database.add(
        ProjectMilestone(
            project_id=project.id,
            title="Milestone",
            status="invalid",
        )
    )

    with pytest.raises(IntegrityError):
        database.flush()


def test_activity_history(database):

    project = make_project(database)

    activity = ProjectActivity(
        project_id=project.id,
        actor_id=project.created_by,
        activity_type="created",
        description="Project created.",
    )

    database.add(activity)
    database.flush()

    assert activity.id is not None
    assert activity.created_at is not None


def test_project_with_tasks_cannot_be_deleted(database):

    project = make_project(database)

    make_task(database, project.id)

    database.delete(project)

    with pytest.raises(IntegrityError):
        database.flush()
