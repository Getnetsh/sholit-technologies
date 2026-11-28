"""Business intelligence and privacy-safe usage tests."""

from datetime import date, datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest

from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import inquiries
from app import ai_insights
from app import ai_provider

from app.ai_provider import AIResult
from app.ai_monitor import UsageMonitor

from app.crm_models import Customer, Lead

from app.pm_models import (
    ManagedProject,
    ProjectTask,
)


@pytest.fixture
def database(monkeypatch):

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    inquiries.Base.metadata.create_all(engine)

    monkeypatch.setattr(
        inquiries,
        "engine",
        engine,
    )

    monkeypatch.setenv(
        "AI_BUSINESS_EXTERNAL_ENABLED",
        "false",
    )

    monkeypatch.setenv(
        "AI_PROVIDER",
        "disabled",
    )

    yield engine

    engine.dispose()


def seed(session):

    actor = uuid4()

    customer = Customer(
        name="PRIVATE_CUSTOMER",
        email="private@example.com",
    )

    session.add(customer)
    session.flush()

    for status in ("new", "won", "lost"):

        session.add(
            Lead(
                customer_id=customer.id,
                title="PRIVATE_LEAD",
                status=status,
                priority="medium",
                next_follow_up_at=datetime(
                    2000, 1, 1,
                    tzinfo=timezone.utc,
                ),
            )
        )

    project = ManagedProject(
        name="PRIVATE_PROJECT",
        description="PRIVATE_DESCRIPTION",
        status="in_progress",
        priority="medium",
        created_by=actor,
        due_date=date(2000, 1, 1),
    )

    session.add(project)
    session.flush()

    for status in ("done", "blocked", "cancelled"):

        session.add(
            ProjectTask(
                project_id=project.id,
                title="PRIVATE_TASK",
                status=status,
                priority="medium",
                created_by=actor,
                due_date=date(2000, 1, 1),
            )
        )

    session.flush()


def test_empty_business_metrics(database):

    with Session(database) as session:

        result = ai_insights.build_metrics(session)

    assert result.total_leads == 0
    assert result.total_projects == 0
    assert result.conversion_rate == 0
    assert result.completion_rate == 0


def test_database_business_metrics(database):

    with Session(database) as session:

        seed(session)

        result = ai_insights.build_metrics(session)

    assert result.total_customers == 1
    assert result.total_leads == 3
    assert result.open_leads == 1
    assert result.won_leads == 1
    assert result.lost_leads == 1
    assert result.overdue_follow_ups == 1
    assert result.unassigned_open_leads == 1
    assert result.conversion_rate == 33.33

    assert result.active_projects == 1
    assert result.overdue_projects == 1

    assert result.total_tasks == 3
    assert result.completed_tasks == 1
    assert result.cancelled_tasks == 1
    assert result.blocked_tasks == 1
    assert result.overdue_tasks == 1
    assert result.completion_rate == 50


def test_insights_high_risk(database):

    with Session(database) as session:

        seed(session)

        metrics = ai_insights.build_metrics(session)

    result = ai_insights.analyze_metrics(metrics)

    assert result.source == "rules"
    assert result.requires_human_review
    assert result.recommendation.risk == "high"


def test_empty_metrics_no_external_request(
    database,
    monkeypatch,
):

    monkeypatch.setenv(
        "AI_BUSINESS_EXTERNAL_ENABLED",
        "true",
    )

    def fail(**kwargs):
        raise AssertionError("Unexpected AI call")

    monkeypatch.setattr(
        ai_insights,
        "generate_text",
        fail,
    )

    with Session(database) as session:

        metrics = ai_insights.build_metrics(session)

    result = ai_insights.analyze_metrics(
        metrics,
        requested=True,
    )

    assert result.source == "rules"


def test_external_context_is_data_minimized(
    database,
    monkeypatch,
):

    monkeypatch.setenv(
        "AI_BUSINESS_EXTERNAL_ENABLED",
        "true",
    )

    with Session(database) as session:

        seed(session)

        metrics = ai_insights.build_metrics(session)

    expected = ai_insights.rule_insights(metrics)

    def fake_generate(**kwargs):

        assert "PRIVATE_" not in kwargs["user_input"]
        assert "private@example.com" not in kwargs["user_input"]

        return AIResult(
            status="success",
            text=expected.model_dump_json(),
        )

    monkeypatch.setattr(
        ai_insights,
        "generate_text",
        fake_generate,
    )

    result = ai_insights.analyze_metrics(
        metrics,
        requested=True,
    )

    assert result.source == "ai"


def test_ai_cannot_downgrade_known_risk(
    database,
    monkeypatch,
):

    monkeypatch.setenv(
        "AI_BUSINESS_EXTERNAL_ENABLED",
        "true",
    )

    with Session(database) as session:

        seed(session)

        metrics = ai_insights.build_metrics(session)

    recommendation = (
        ai_insights.rule_insights(metrics)
        .model_copy(update={"risk": "low"})
    )

    monkeypatch.setattr(
        ai_insights,
        "generate_text",
        lambda **kwargs: AIResult(
            status="success",
            text=recommendation.model_dump_json(),
        ),
    )

    result = ai_insights.analyze_metrics(
        metrics,
        requested=True,
    )

    assert result.source == "rules"
    assert result.recommendation.risk == "high"


def test_usage_monitor_counts():

    monitor = UsageMonitor()

    monitor.record(
        AIResult(
            status="success",
            text="PRIVATE_RESPONSE",
            input_tokens=100,
            output_tokens=25,
        )
    )

    monitor.record(AIResult(status="timeout"))
    monitor.record(AIResult(status="disabled"))

    result = monitor.snapshot()

    assert result["generation_attempts"] == 3
    assert result["successful_generations"] == 1
    assert result["total_tokens"] == 125
    assert result["attempts_with_reported_usage"] == 1

    assert result["status_counts"]["timeout"] == 1

    assert "PRIVATE_RESPONSE" not in str(result)


def test_usage_monitor_thread_safety():

    monitor = UsageMonitor()

    def record(_):

        monitor.record(
            AIResult(
                status="success",
                input_tokens=10,
                output_tokens=5,
            )
        )

    with ThreadPoolExecutor(max_workers=8) as pool:

        list(pool.map(record, range(100)))

    result = monitor.snapshot()

    assert result["generation_attempts"] == 100
    assert result["total_tokens"] == 1500


def test_provider_monitor_integration(monkeypatch):

    monitor = UsageMonitor()

    monkeypatch.setattr(
        ai_provider,
        "usage_monitor",
        monitor,
    )

    monkeypatch.setenv(
        "AI_PROVIDER",
        "disabled",
    )

    result = ai_provider.generate_text(
        "Instructions",
        "PRIVATE_INPUT",
    )

    assert result.status == "disabled"

    usage = monitor.snapshot()

    assert usage["generation_attempts"] == 1
    assert usage["status_counts"]["disabled"] == 1
    assert "PRIVATE_INPUT" not in str(usage)


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/insights"),
        ("POST", "/insights/analyze"),
        ("GET", "/usage"),
    ],
)
def test_admin_ai_requires_authentication(
    database,
    method,
    path,
):

    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)

    url = "/api/v1/admin/ai" + path

    response = (
        client.post(url, json={})
        if method == "POST"
        else client.get(url)
    )

    assert response.status_code == 401


@pytest.mark.parametrize(
    "role",
    ["support_manager", "employee"],
)
def test_nonadmin_ai_access_denied(
    database,
    monkeypatch,
    role,
):

    from fastapi.testclient import TestClient
    from app.main import app

    monkeypatch.setattr(
        "app.pm_security.verified_user",
        lambda credentials: {
            "id": str(uuid4()),
            "app_metadata": {
                "sholit_role": role,
            },
        },
    )

    client = TestClient(app)

    response = client.get(
        "/api/v1/admin/ai/insights",
        headers={
            "Authorization": "Bearer isolated-test",
        },
    )

    assert response.status_code == 403


def test_authenticated_admin_business_intelligence(
    database,
    monkeypatch,
):

    from fastapi.testclient import TestClient
    from app.main import app

    with Session(database) as session:

        seed(session)
        session.commit()

    monkeypatch.setattr(
        "app.pm_security.verified_user",
        lambda credentials: {
            "id": str(uuid4()),
            "app_metadata": {
                "sholit_role": "super_admin",
            },
        },
    )

    headers = {
        "Authorization": "Bearer isolated-test",
    }

    client = TestClient(app)

    base = "/api/v1/admin/ai"

    metrics = client.get(
        base + "/insights",
        headers=headers,
    )

    assert metrics.status_code == 200
    assert metrics.headers["cache-control"] == "no-store"
    assert metrics.json()["total_leads"] == 3

    analysis = client.post(
        base + "/insights/analyze",
        headers=headers,
        json={"use_external_ai": False},
    )

    assert analysis.status_code == 200
    assert analysis.json()["source"] == "rules"
    assert analysis.json()["requires_human_review"]

    usage = client.get(
        base + "/usage",
        headers=headers,
    )

    assert usage.status_code == 200
    assert usage.json()["scope"] == "current_process"

    assert "PRIVATE_" not in metrics.text
    assert "PRIVATE_" not in analysis.text


def test_ai_routes_registered():

    from app.main import app

    paths = app.openapi()["paths"]

    assert "get" in paths[
        "/api/v1/admin/ai/insights"
    ]

    assert "post" in paths[
        "/api/v1/admin/ai/insights/analyze"
    ]

    assert "get" in paths[
        "/api/v1/admin/ai/usage"
    ]


def test_ai_crm_and_project_authorized(
    database,
    monkeypatch,
):

    from fastapi.testclient import TestClient
    from sqlalchemy import select
    from app.main import app

    with Session(database) as session:

        seed(session)

        lead_id = session.scalar(
            select(Lead.id)
            .where(Lead.status == "new")
        )

        project_id = session.scalar(
            select(ManagedProject.id)
        )

        session.commit()

    identity = {
        "id": str(uuid4()),
        "app_metadata": {
            "sholit_role": "super_admin",
        },
    }

    monkeypatch.setattr(
        "app.crm_security.verified_user",
        lambda credentials: identity,
    )

    monkeypatch.setattr(
        "app.pm_security.verified_user",
        lambda credentials: identity,
    )

    headers = {
        "Authorization": "Bearer isolated-ai-test",
    }

    client = TestClient(app)

    base = "/api/v1/admin/ai"

    lead = client.post(
        f"{base}/crm/leads/{lead_id}/analyze",
        headers=headers,
        json={"use_external_ai": False},
    )

    project = client.post(
        f"{base}/projects/{project_id}/plan",
        headers=headers,
        json={"use_external_ai": False},
    )

    for response in (lead, project):

        assert response.status_code == 200
        assert response.headers["cache-control"] == "no-store"
        assert response.json()["source"] == "rules"
        assert response.json()["requires_human_review"]
        assert "PRIVATE_" not in response.text

    identity["app_metadata"]["sholit_role"] = "employee"

    lead = client.post(
        f"{base}/crm/leads/{lead_id}/analyze",
        headers=headers,
        json={},
    )

    project = client.post(
        f"{base}/projects/{project_id}/plan",
        headers=headers,
        json={},
    )

    assert lead.status_code == 403
    assert project.status_code == 404

    with Session(database) as session:

        assert session.get(Lead, lead_id).status == "new"

        assert session.get(
            ManagedProject, project_id
        ).status == "in_progress"


def test_ai_missing_records_return_404(
    database,
    monkeypatch,
):

    from fastapi.testclient import TestClient
    from app.main import app

    identity = {
        "id": str(uuid4()),
        "app_metadata": {
            "sholit_role": "super_admin",
        },
    }

    for module in ("crm_security", "pm_security"):

        monkeypatch.setattr(
            f"app.{module}.verified_user",
            lambda credentials: identity,
        )

    client = TestClient(app)

    headers = {
        "Authorization": "Bearer isolated-ai-test",
    }

    base = "/api/v1/admin/ai"

    paths = [
        f"{base}/crm/leads/{uuid4()}/analyze",
        f"{base}/projects/{uuid4()}/plan",
    ]

    for path in paths:

        assert client.post(
            path,
            headers=headers,
            json={},
        ).status_code == 404
