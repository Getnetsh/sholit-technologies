from uuid import uuid4

import pytest

from fastapi.testclient import TestClient

from sqlalchemy import (
    create_engine,
    event,
    select,
    func,
)

from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import inquiries
from app.inquiries import Base
from app.main import app

from app.crm_models import Customer, Lead

from app.pm_models import (
    ManagedProject,
    ProjectMember,
    ProjectActivity,
)


PREFIX = "/api/v1/admin/pm/projects"

HEADERS = {
    "Authorization": "Bearer isolated-pm-test-token",
}


@pytest.fixture
def database(monkeypatch):

    engine = create_engine(
        "sqlite://",
        connect_args={
            "check_same_thread": False,
        },
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)

    monkeypatch.setattr(
        inquiries,
        "engine",
        engine,
    )

    identity = uuid4()

    auth = {
        "id": str(identity),
        "app_metadata": {
            "sholit_role": "super_admin",
        },
    }

    def verified_user(credentials):

        if credentials is None:

            from fastapi import HTTPException

            raise HTTPException(status_code=401)

        return auth

    monkeypatch.setattr(
        "app.pm_security.verified_user",
        verified_user,
    )

    with Session(engine) as session:

        customer = Customer(
            name="Test customer",
            email="customer@example.com",
        )

        session.add(customer)
        session.flush()

        won = Lead(
            title="Won software contract",
            customer_id=customer.id,
            status="won",
            priority="high",
        )

        pending = Lead(
            title="Pending software contract",
            status="new",
        )

        session.add_all([won, pending])
        session.flush()

        ids = {
            "customer": str(customer.id),
            "won": str(won.id),
            "pending": str(pending.id),
        }

        session.commit()

    try:

        with TestClient(app) as client:

            yield client, engine, ids, auth, identity

    finally:

        engine.dispose()


def create(client, name="Software project", **changes):

    return client.post(
        PREFIX,
        headers=HEADERS,
        json={
            "name": name,
            **changes,
        },
    )


def test_authentication_required(database):

    client, *_ = database

    assert client.get(PREFIX).status_code == 401


@pytest.mark.parametrize(
    "role",
    ["customer", "content_editor", "unknown"],
)
def test_restricted_role(database, role):

    client, engine, ids, auth, identity = database

    auth["app_metadata"]["sholit_role"] = role

    response = client.get(
        PREFIX,
        headers=HEADERS,
    )

    assert response.status_code == 403


def test_manual_project_creation(database):

    client, engine, ids, auth, identity = database

    response = create(
        client,
        customer_id=ids["customer"],
    )

    assert response.status_code == 201

    project = response.json()

    assert project["status"] == "planning"
    assert project["priority"] == "medium"
    assert project["created_by"] == str(identity)
    assert project["customer_id"] == ids["customer"]

    assert response.headers["cache-control"] == "no-store"

    with Session(engine) as session:

        from uuid import UUID

        project_id = UUID(project["id"])

        member = session.get(
            ProjectMember,
            (project_id, identity),
        )

        assert member.project_role == "manager"

        activity = session.scalar(
            select(ProjectActivity)
            .where(
                ProjectActivity.project_id
                == project_id
            )
        )

        assert activity.actor_id == identity
        assert activity.activity_type == "created"


def test_invalid_customer_rejected(database):

    client, *_ = database

    response = create(
        client,
        customer_id=str(uuid4()),
    )

    assert response.status_code == 404


def test_employee_cannot_create_project(database):

    client, engine, ids, auth, identity = database

    auth["app_metadata"]["sholit_role"] = "employee"

    assert create(client).status_code == 403


def test_list_projects(database):

    client, *_ = database

    assert create(client, "Alpha project").status_code == 201
    assert create(client, "Beta project").status_code == 201

    response = client.get(
        PREFIX,
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 2


def test_project_pagination(database):

    client, *_ = database

    create(client, "First")
    create(client, "Second")

    response = client.get(
        PREFIX,
        headers=HEADERS,
        params={"page_size": 1},
    )

    data = response.json()

    assert response.status_code == 200
    assert len(data["items"]) == 1
    assert data["total"] == 2
    assert data["has_next_page"] is True


def test_search_projects(database):

    client, *_ = database

    create(client, "Enterprise API")
    create(client, "Mobile website")

    response = client.get(
        PREFIX,
        headers=HEADERS,
        params={"search": "enterprise"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["name"] == "Enterprise API"


def test_search_wildcards_are_literal(database):

    client, *_ = database

    create(client, "Delivery 100%")
    create(client, "Another project")

    response = client.get(
        PREFIX,
        headers=HEADERS,
        params={"search": "%"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1


def test_priority_filter(database):

    client, *_ = database

    create(client, "High priority", priority="high")
    create(client, "Low priority", priority="low")

    response = client.get(
        PREFIX,
        headers=HEADERS,
        params={"priority": "high"},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1


def test_member_project_isolation(database):

    from uuid import UUID

    client, engine, ids, auth, identity = database

    first = create(client, "Accessible project").json()
    second = create(client, "Private project").json()

    employee = uuid4()

    with Session(engine) as session:

        session.add(
            ProjectMember(
                project_id=UUID(first["id"]),
                staff_id=employee,
                project_role="developer",
                added_by=identity,
            )
        )

        session.commit()

    auth["id"] = str(employee)
    auth["app_metadata"]["sholit_role"] = "employee"

    response = client.get(
        PREFIX,
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["id"] == first["id"]

    response = client.get(
        PREFIX + "/" + second["id"],
        headers=HEADERS,
    )

    assert response.status_code == 404


def test_project_detail(database):

    client, *_ = database

    project = create(client).json()

    response = client.get(
        PREFIX + "/" + project["id"],
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["id"] == project["id"]


def test_missing_project(database):

    client, *_ = database

    response = client.get(
        PREFIX + "/" + str(uuid4()),
        headers=HEADERS,
    )

    assert response.status_code == 404


def test_project_update(database):

    client, *_ = database

    project = create(client).json()

    response = client.patch(
        PREFIX + "/" + project["id"],
        headers=HEADERS,
        json={
            "name": "Updated project",
            "status": "in_progress",
            "priority": "high",
        },
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Updated project"
    assert response.json()["status"] == "in_progress"
    assert response.json()["priority"] == "high"


def test_invalid_status_transition(database):

    client, *_ = database

    project = create(client).json()

    response = client.patch(
        PREFIX + "/" + project["id"],
        headers=HEADERS,
        json={"status": "completed"},
    )

    assert response.status_code == 409


def test_partial_date_update_validates_existing_date(database):

    client, *_ = database

    project = create(
        client,
        start_date="2026-12-10",
        due_date="2026-12-20",
    ).json()

    response = client.patch(
        PREFIX + "/" + project["id"],
        headers=HEADERS,
        json={"due_date": "2026-12-01"},
    )

    assert response.status_code == 422


def test_employee_cannot_update_project(database):

    from uuid import UUID

    client, engine, ids, auth, identity = database

    project = create(client).json()

    employee = uuid4()

    with Session(engine) as session:

        session.add(
            ProjectMember(
                project_id=UUID(project["id"]),
                staff_id=employee,
                project_role="developer",
                added_by=identity,
            )
        )

        session.commit()

    auth["id"] = str(employee)
    auth["app_metadata"]["sholit_role"] = "employee"

    response = client.patch(
        PREFIX + "/" + project["id"],
        headers=HEADERS,
        json={"name": "Unauthorized update"},
    )

    assert response.status_code == 403


def test_won_lead_conversion(database):

    client, engine, ids, auth, identity = database

    response = client.post(
        PREFIX + "/convert",
        headers=HEADERS,
        json={"lead_id": ids["won"]},
    )

    assert response.status_code == 201

    project = response.json()

    assert project["lead_id"] == ids["won"]
    assert project["customer_id"] == ids["customer"]
    assert project["name"] == "Won software contract"
    assert project["priority"] == "high"
    assert project["status"] == "planning"

    with Session(engine) as session:

        from uuid import UUID

        lead = session.get(
            Lead,
            UUID(ids["won"]),
        )

        assert lead.status == "won"


def test_duplicate_conversion_rejected(database):

    client, engine, ids, auth, identity = database

    payload = {"lead_id": ids["won"]}

    first = client.post(
        PREFIX + "/convert",
        headers=HEADERS,
        json=payload,
    )

    second = client.post(
        PREFIX + "/convert",
        headers=HEADERS,
        json=payload,
    )

    assert first.status_code == 201
    assert second.status_code == 409

    with Session(engine) as session:

        total = session.scalar(
            select(func.count())
            .select_from(ManagedProject)
        )

        assert total == 1


def test_nonwon_conversion_rejected(database):

    client, engine, ids, auth, identity = database

    response = client.post(
        PREFIX + "/convert",
        headers=HEADERS,
        json={"lead_id": ids["pending"]},
    )

    assert response.status_code == 409


def test_missing_lead_conversion(database):

    client, *_ = database

    response = client.post(
        PREFIX + "/convert",
        headers=HEADERS,
        json={"lead_id": str(uuid4())},
    )

    assert response.status_code == 404


def test_employee_cannot_convert_lead(database):

    client, engine, ids, auth, identity = database

    auth["app_metadata"]["sholit_role"] = "employee"

    response = client.post(
        PREFIX + "/convert",
        headers=HEADERS,
        json={"lead_id": ids["won"]},
    )

    assert response.status_code == 403


def test_conversion_customer_override_rejected(database):

    client, engine, ids, auth, identity = database

    response = client.post(
        PREFIX + "/convert",
        headers=HEADERS,
        json={
            "lead_id": ids["won"],
            "customer_id": str(uuid4()),
        },
    )

    assert response.status_code == 422


def test_project_creation_atomic_rollback(
    database,
    monkeypatch,
):

    from sqlalchemy.exc import SQLAlchemyError

    client, engine, ids, auth, identity = database

    def fail_activity(*args, **kwargs):

        raise SQLAlchemyError("Simulated storage failure")

    monkeypatch.setattr(
        "app.pm_service.record_activity",
        fail_activity,
    )

    response = create(client)

    assert response.status_code == 503
    assert "Simulated storage failure" not in response.text

    with Session(engine) as session:

        for model in (
            ManagedProject,
            ProjectMember,
            ProjectActivity,
        ):

            total = session.scalar(
                select(func.count())
                .select_from(model)
            )

            assert total == 0


def work_project(database):

    client, *_ = database

    result = create(client)

    assert result.status_code == 201

    return PREFIX + "/" + result.json()["id"]


def work_task(client, path, **changes):

    return client.post(
        path + "/tasks",
        headers=HEADERS,
        json={
            "title": "Implement feature",
            **changes,
        },
    )


def work_milestone(client, path, **changes):

    return client.post(
        path + "/milestones",
        headers=HEADERS,
        json={
            "title": "First delivery",
            **changes,
        },
    )


def test_create_project_task(database):

    client, *_ = database
    path = work_project(database)

    response = work_task(client, path)

    assert response.status_code == 201
    assert response.json()["status"] == "todo"
    assert response.headers["cache-control"] == "no-store"


def test_list_project_tasks(database):

    client, *_ = database
    path = work_project(database)

    assert work_task(client, path).status_code == 201

    response = client.get(
        path + "/tasks",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1


def test_project_task_detail(database):

    client, *_ = database
    path = work_project(database)

    task = work_task(client, path).json()

    response = client.get(
        path + "/tasks/" + task["id"],
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["id"] == task["id"]


def test_project_task_update(database):

    client, *_ = database
    path = work_project(database)

    task = work_task(client, path).json()

    response = client.patch(
        path + "/tasks/" + task["id"],
        headers=HEADERS,
        json={
            "title": "Updated task",
            "priority": "high",
        },
    )

    assert response.status_code == 200
    assert response.json()["title"] == "Updated task"
    assert response.json()["priority"] == "high"


def test_task_status_workflow(database):

    client, *_ = database
    path = work_project(database)

    task = work_task(client, path).json()

    endpoint = path + "/tasks/" + task["id"] + "/progress"

    for status in ("in_progress", "in_review", "done"):

        response = client.patch(
            endpoint,
            headers=HEADERS,
            json={"status": status},
        )

        assert response.status_code == 200
        assert response.json()["status"] == status


def test_task_status_skip_rejected(database):

    client, *_ = database
    path = work_project(database)

    task = work_task(client, path).json()

    response = client.patch(
        path + "/tasks/" + task["id"] + "/progress",
        headers=HEADERS,
        json={"status": "done"},
    )

    assert response.status_code == 409


def test_task_invalid_partial_dates(database):

    client, *_ = database
    path = work_project(database)

    task = work_task(
        client,
        path,
        start_date="2026-12-10",
        due_date="2026-12-20",
    ).json()

    response = client.patch(
        path + "/tasks/" + task["id"],
        headers=HEADERS,
        json={"due_date": "2026-12-01"},
    )

    assert response.status_code == 422


def test_cross_project_task_isolation(database):

    client, *_ = database

    first = work_project(database)
    second = work_project(database)

    task = work_task(client, first).json()

    response = client.get(
        second + "/tasks/" + task["id"],
        headers=HEADERS,
    )

    assert response.status_code == 404


def test_nonmember_assignee_rejected(database):

    client, *_ = database
    path = work_project(database)

    response = work_task(
        client,
        path,
        assignee_id=str(uuid4()),
    )

    assert response.status_code == 422


def test_task_manager_assignment(database):

    client, engine, ids, auth, identity = database

    path = work_project(database)

    response = work_task(
        client,
        path,
        assignee_id=str(identity),
    )

    assert response.status_code == 201
    assert response.json()["assignee_id"] == str(identity)


def test_create_milestone(database):

    client, *_ = database
    path = work_project(database)

    response = work_milestone(client, path)

    assert response.status_code == 201
    assert response.json()["status"] == "pending"


def test_list_milestones(database):

    client, *_ = database
    path = work_project(database)

    assert work_milestone(client, path).status_code == 201

    response = client.get(
        path + "/milestones",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1


def test_milestone_detail(database):

    client, *_ = database
    path = work_project(database)

    milestone = work_milestone(client, path).json()

    response = client.get(
        path + "/milestones/" + milestone["id"],
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["id"] == milestone["id"]


def test_milestone_update(database):

    client, *_ = database
    path = work_project(database)

    milestone = work_milestone(client, path).json()

    response = client.patch(
        path + "/milestones/" + milestone["id"],
        headers=HEADERS,
        json={"status": "in_progress"},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "in_progress"


def test_task_milestone_link(database):

    client, *_ = database
    path = work_project(database)

    milestone = work_milestone(client, path).json()

    response = work_task(
        client,
        path,
        milestone_id=milestone["id"],
    )

    assert response.status_code == 201
    assert response.json()["milestone_id"] == milestone["id"]


def test_cross_project_milestone_link(database):

    client, *_ = database

    first = work_project(database)
    second = work_project(database)

    milestone = work_milestone(client, first).json()

    response = work_task(
        client,
        second,
        milestone_id=milestone["id"],
    )

    assert response.status_code == 404


def test_unfinished_milestone_cannot_complete(database):

    client, *_ = database
    path = work_project(database)

    milestone = work_milestone(client, path).json()

    endpoint = path + "/milestones/" + milestone["id"]

    assert client.patch(
        endpoint,
        headers=HEADERS,
        json={"status": "in_progress"},
    ).status_code == 200

    assert work_task(
        client,
        path,
        milestone_id=milestone["id"],
    ).status_code == 201

    response = client.patch(
        endpoint,
        headers=HEADERS,
        json={"status": "completed"},
    )

    assert response.status_code == 409


def test_completed_milestone_rejects_active_task(database):

    client, *_ = database
    path = work_project(database)

    milestone = work_milestone(client, path).json()

    endpoint = path + "/milestones/" + milestone["id"]

    for status in ("in_progress", "completed"):

        assert client.patch(
            endpoint,
            headers=HEADERS,
            json={"status": status},
        ).status_code == 200

    response = work_task(
        client,
        path,
        milestone_id=milestone["id"],
    )

    assert response.status_code == 409


def test_unfinished_project_cannot_complete(database):

    client, *_ = database
    path = work_project(database)

    assert work_task(client, path).status_code == 201

    for status in ("in_progress", "under_review"):

        assert client.patch(
            path,
            headers=HEADERS,
            json={"status": status},
        ).status_code == 200

    response = client.patch(
        path,
        headers=HEADERS,
        json={"status": "completed"},
    )

    assert response.status_code == 409


def test_closed_project_cannot_create_task(database):

    client, *_ = database
    path = work_project(database)

    assert client.patch(
        path,
        headers=HEADERS,
        json={"status": "cancelled"},
    ).status_code == 200

    assert work_task(client, path).status_code == 409


@pytest.mark.parametrize(
    "suffix",
    ["/tasks", "/milestones"],
)
def test_work_authentication_required(database, suffix):

    client, *_ = database
    path = work_project(database)

    assert client.get(path + suffix).status_code == 401


@pytest.mark.parametrize(
    "role",
    ["developer", "designer", "tester", "member", "viewer"],
)
def test_nonmanager_cannot_create_tasks(database, role):

    from uuid import UUID

    client, engine, ids, auth, identity = database

    path = work_project(database)
    project_id = UUID(path.rsplit("/", 1)[1])
    employee = uuid4()

    with Session(engine) as session:

        session.add(
            ProjectMember(
                project_id=project_id,
                staff_id=employee,
                project_role=role,
                added_by=identity,
            )
        )

        session.commit()

    auth["id"] = str(employee)
    auth["app_metadata"]["sholit_role"] = "employee"

    assert work_task(client, path).status_code == 403
    assert work_milestone(client, path).status_code == 403


def test_employee_assigned_task_progress(database):

    from uuid import UUID

    client, engine, ids, auth, identity = database

    path = work_project(database)
    project_id = UUID(path.rsplit("/", 1)[1])
    employee = uuid4()

    with Session(engine) as session:

        session.add(
            ProjectMember(
                project_id=project_id,
                staff_id=employee,
                project_role="developer",
                added_by=identity,
            )
        )

        session.commit()

    task = work_task(
        client,
        path,
        assignee_id=str(employee),
    ).json()

    auth["id"] = str(employee)
    auth["app_metadata"]["sholit_role"] = "employee"

    endpoint = path + "/tasks/" + task["id"]

    assert client.patch(
        endpoint,
        headers=HEADERS,
        json={"title": "Unauthorized edit"},
    ).status_code == 403

    for status in ("in_progress", "in_review"):

        assert client.patch(
            endpoint + "/progress",
            headers=HEADERS,
            json={"status": status},
        ).status_code == 200

    assert client.patch(
        endpoint + "/progress",
        headers=HEADERS,
        json={"status": "done"},
    ).status_code == 403


def test_task_activity_failure_rolls_back(
    database,
    monkeypatch,
):

    from sqlalchemy.exc import SQLAlchemyError
    from app.pm_models import ProjectTask

    client, engine, ids, auth, identity = database

    path = work_project(database)

    def fail_activity(*args, **kwargs):

        raise SQLAlchemyError("Simulated activity failure")

    monkeypatch.setattr(
        "app.pm_work_service.record_activity",
        fail_activity,
    )

    response = work_task(client, path)

    assert response.status_code == 503
    assert "Simulated activity failure" not in response.text

    with Session(engine) as session:

        total = session.scalar(
            select(func.count()).select_from(ProjectTask)
        )

        assert total == 0


def add_test_member(
    database,
    path,
    monkeypatch,
    role="developer",
):

    client, *_ = database

    identity = uuid4()

    monkeypatch.setattr(
        "app.pm_team_service.eligible_pm_staff",
        lambda session, staff_id: True,
    )

    response = client.post(
        path + "/members",
        headers=HEADERS,
        json={
            "staff_id": str(identity),
            "project_role": role,
        },
    )

    assert response.status_code == 201

    return str(identity)


def test_project_creator_in_member_list(database):

    client, engine, ids, auth, identity = database

    path = work_project(database)

    response = client.get(
        path + "/members",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1

    member = response.json()["items"][0]

    assert member["staff_id"] == str(identity)
    assert member["project_role"] == "manager"


@pytest.mark.parametrize(
    "role",
    ["manager", "developer", "designer", "tester", "member", "viewer"],
)
def test_add_project_member(database, monkeypatch, role):

    client, *_ = database

    path = work_project(database)

    staff_id = add_test_member(
        database,
        path,
        monkeypatch,
        role,
    )

    response = client.get(
        path + "/members",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 2

    members = {
        item["staff_id"]: item["project_role"]
        for item in response.json()["items"]
    }

    assert members[staff_id] == role


def test_ineligible_staff_rejected(database, monkeypatch):

    client, *_ = database

    path = work_project(database)

    monkeypatch.setattr(
        "app.pm_team_service.eligible_pm_staff",
        lambda session, staff_id: False,
    )

    response = client.post(
        path + "/members",
        headers=HEADERS,
        json={"staff_id": str(uuid4())},
    )

    assert response.status_code == 422


def test_duplicate_project_member_rejected(
    database,
    monkeypatch,
):

    client, *_ = database

    path = work_project(database)

    staff_id = add_test_member(
        database,
        path,
        monkeypatch,
    )

    response = client.post(
        path + "/members",
        headers=HEADERS,
        json={"staff_id": staff_id},
    )

    assert response.status_code == 409


def test_update_project_member_role(database, monkeypatch):

    client, *_ = database

    path = work_project(database)

    staff_id = add_test_member(
        database,
        path,
        monkeypatch,
    )

    response = client.patch(
        path + "/members/" + staff_id,
        headers=HEADERS,
        json={"project_role": "tester"},
    )

    assert response.status_code == 200
    assert response.json()["project_role"] == "tester"


def test_last_manager_cannot_be_removed(database):

    client, engine, ids, auth, identity = database

    path = work_project(database)

    response = client.delete(
        path + "/members/" + str(identity),
        headers=HEADERS,
    )

    assert response.status_code == 409


def test_last_manager_cannot_be_demoted(
    database,
    monkeypatch,
):

    client, engine, ids, auth, identity = database

    path = work_project(database)

    monkeypatch.setattr(
        "app.pm_team_service.eligible_pm_staff",
        lambda session, staff_id: True,
    )

    response = client.patch(
        path + "/members/" + str(identity),
        headers=HEADERS,
        json={"project_role": "developer"},
    )

    assert response.status_code == 409


def test_remove_unassigned_member(database, monkeypatch):

    client, *_ = database

    path = work_project(database)

    staff_id = add_test_member(
        database,
        path,
        monkeypatch,
    )

    response = client.delete(
        path + "/members/" + staff_id,
        headers=HEADERS,
    )

    assert response.status_code == 204
    assert response.content == b""

    result = client.get(
        path + "/members",
        headers=HEADERS,
    )

    assert result.json()["total"] == 1


def test_assigned_member_cannot_be_removed(
    database,
    monkeypatch,
):

    client, *_ = database

    path = work_project(database)

    staff_id = add_test_member(
        database,
        path,
        monkeypatch,
    )

    assert work_task(
        client,
        path,
        assignee_id=staff_id,
    ).status_code == 201

    response = client.delete(
        path + "/members/" + staff_id,
        headers=HEADERS,
    )

    assert response.status_code == 409


def test_assigned_member_cannot_become_viewer(
    database,
    monkeypatch,
):

    client, *_ = database

    path = work_project(database)

    staff_id = add_test_member(
        database,
        path,
        monkeypatch,
    )

    assert work_task(
        client,
        path,
        assignee_id=staff_id,
    ).status_code == 201

    response = client.patch(
        path + "/members/" + staff_id,
        headers=HEADERS,
        json={"project_role": "viewer"},
    )

    assert response.status_code == 409


def test_nonadmin_cannot_manage_members(
    database,
    monkeypatch,
):

    client, engine, ids, auth, identity = database

    path = work_project(database)

    staff_id = add_test_member(
        database,
        path,
        monkeypatch,
        "manager",
    )

    auth["id"] = staff_id
    auth["app_metadata"]["sholit_role"] = "employee"

    assert client.get(
        path + "/members",
        headers=HEADERS,
    ).status_code == 200

    assert client.post(
        path + "/members",
        headers=HEADERS,
        json={"staff_id": str(uuid4())},
    ).status_code == 403

    assert client.patch(
        path + "/members/" + staff_id,
        headers=HEADERS,
        json={"project_role": "developer"},
    ).status_code == 403

    assert client.delete(
        path + "/members/" + staff_id,
        headers=HEADERS,
    ).status_code == 403


def test_empty_project_progress(database):

    client, *_ = database

    path = work_project(database)

    response = client.get(
        path + "/progress",
        headers=HEADERS,
    )

    assert response.status_code == 200

    assert response.json() == {
        "total_tasks": 0,
        "completed_tasks": 0,
        "cancelled_tasks": 0,
        "overdue_tasks": 0,
        "completion_rate": 0.0,
    }


def test_project_progress_calculation(database):

    client, *_ = database

    path = work_project(database)

    completed = work_task(client, path).json()
    cancelled = work_task(client, path).json()

    overdue = work_task(
        client,
        path,
        due_date="2000-01-01",
    )

    assert overdue.status_code == 201

    endpoint = (
        path + "/tasks/"
        + completed["id"]
        + "/progress"
    )

    for status in ("in_progress", "in_review", "done"):

        assert client.patch(
            endpoint,
            headers=HEADERS,
            json={"status": status},
        ).status_code == 200

    assert client.patch(
        path + "/tasks/"
        + cancelled["id"]
        + "/progress",
        headers=HEADERS,
        json={"status": "cancelled"},
    ).status_code == 200

    response = client.get(
        path + "/progress",
        headers=HEADERS,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_tasks"] == 3
    assert data["completed_tasks"] == 1
    assert data["cancelled_tasks"] == 1
    assert data["overdue_tasks"] == 1
    assert data["completion_rate"] == 50.0


def test_project_activity_history(database):

    client, *_ = database

    path = work_project(database)

    assert work_task(client, path).status_code == 201

    response = client.get(
        path + "/activities",
        headers=HEADERS,
    )

    assert response.status_code == 200

    kinds = {
        item["activity_type"]
        for item in response.json()["items"]
    }

    assert {"created", "task_created"} <= kinds


@pytest.mark.parametrize(
    "suffix",
    ["/members", "/progress", "/activities"],
)
def test_team_reporting_requires_authentication(
    database,
    suffix,
):

    client, *_ = database

    path = work_project(database)

    assert client.get(path + suffix).status_code == 401


@pytest.mark.parametrize(
    "suffix",
    ["/members", "/progress", "/activities"],
)
def test_team_reporting_project_isolation(
    database,
    suffix,
):

    client, engine, ids, auth, identity = database

    path = work_project(database)

    auth["id"] = str(uuid4())
    auth["app_metadata"]["sholit_role"] = "employee"

    response = client.get(
        path + suffix,
        headers=HEADERS,
    )

    assert response.status_code == 404


def test_staff_directory_admin_only(database):

    client, engine, ids, auth, identity = database

    auth["app_metadata"]["sholit_role"] = "employee"

    response = client.get(
        "/api/v1/admin/pm/staff",
        headers=HEADERS,
    )

    assert response.status_code == 403


def test_staff_directory_response(database, monkeypatch):

    client, engine, ids, auth, identity = database

    monkeypatch.setattr(
        "app.pm_team.list_pm_staff",
        lambda session, page, page_size: (
            1,
            [{
                "id": identity,
                "email": "staff@example.com",
                "role": "super_admin",
            }],
        ),
    )

    response = client.get(
        "/api/v1/admin/pm/staff",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1


def test_member_creation_atomic_rollback(
    database,
    monkeypatch,
):

    from sqlalchemy.exc import SQLAlchemyError

    client, *_ = database

    path = work_project(database)

    monkeypatch.setattr(
        "app.pm_team_service.eligible_pm_staff",
        lambda session, staff_id: True,
    )

    def fail_activity(*args, **kwargs):

        raise SQLAlchemyError("Simulated activity failure")

    monkeypatch.setattr(
        "app.pm_team_service.record_activity",
        fail_activity,
    )

    response = client.post(
        path + "/members",
        headers=HEADERS,
        json={"staff_id": str(uuid4())},
    )

    assert response.status_code == 503
    assert "Simulated activity failure" not in response.text

    members = client.get(
        path + "/members",
        headers=HEADERS,
    )

    assert members.json()["total"] == 1
