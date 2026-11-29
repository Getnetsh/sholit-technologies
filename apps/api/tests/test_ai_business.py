"""Business AI isolation and recommendation tests."""

from datetime import (
    date,
    datetime,
    timedelta,
    timezone,
)

from types import SimpleNamespace
from uuid import uuid4

import pytest

from pydantic import ValidationError

from app import ai_business_service as service

from app.ai_provider import AIResult

from app.ai_business_schemas import (
    AIRequest,
    LeadAdvice,
)


@pytest.fixture(autouse=True)
def isolated_ai(monkeypatch):

    monkeypatch.setenv(
        "AI_BUSINESS_EXTERNAL_ENABLED",
        "false",
    )

    def deny_network(*args, **kwargs):

        raise AssertionError(
            "Unexpected external AI request"
        )

    monkeypatch.setattr(
        service,
        "generate_text",
        deny_network,
    )


def lead(**changes):

    values = {
        "status": "new",
        "priority": "medium",
        "assigned_to": None,
        "next_follow_up_at": None,
        "title": "CONFIDENTIAL_TITLE",
        "customer_id": uuid4(),
        "email": "private@example.com",
    }

    return SimpleNamespace(
        **(values | changes)
    )


def project(**changes):

    values = {
        "status": "planning",
        "priority": "medium",
        "due_date": None,
        "name": "CONFIDENTIAL_PROJECT",
        "description": "CONFIDENTIAL_DESCRIPTION",
    }

    return SimpleNamespace(
        **(values | changes)
    )


def progress(**changes):

    values = {
        "total_tasks": 0,
        "completed_tasks": 0,
        "cancelled_tasks": 0,
        "overdue_tasks": 0,
        "completion_rate": 0,
    }

    return SimpleNamespace(
        **(values | changes)
    )


def test_local_lead_recommendation():

    result = service.analyze_lead(lead())

    assert result.source == "rules"
    assert result.requires_human_review
    assert result.recommendation.qualification == "unassessed"


def test_overdue_lead_recommendation():

    result = service.analyze_lead(
        lead(
            next_follow_up_at=(
                datetime.now(timezone.utc)
                - timedelta(days=1)
            )
        )
    )

    assert result.recommendation.risk == "high"

    assert (
        result.recommendation.suggested_priority
        == "high"
    )


@pytest.mark.parametrize(
    "status",
    ["won", "lost"],
)
def test_closed_lead_recommendation(status):

    result = service.analyze_lead(
        lead(status=status)
    )

    assert result.recommendation.qualification == "closed"


def test_missing_assignment_recommendation():

    result = service.analyze_lead(lead())

    assert any(
        "Assign" in action
        for action in result.recommendation.next_actions
    )


def test_lead_context_excludes_private_data():

    context = service.lead_context(lead())

    assert set(context) == {
        "status",
        "priority",
        "assigned",
        "has_follow_up",
        "overdue_follow_up",
    }

    assert "CONFIDENTIAL" not in str(context)
    assert "private@example.com" not in str(context)


def test_local_project_plan():

    result = service.plan_project(
        project(),
        progress(),
    )

    assert result.source == "rules"
    assert result.requires_human_review
    assert result.recommendation.suggested_tasks
    assert result.recommendation.suggested_milestones


def test_overdue_project():

    result = service.plan_project(
        project(due_date=date(2000, 1, 1)),
        progress(),
    )

    assert result.recommendation.risk == "high"


def test_overdue_tasks():

    result = service.plan_project(
        project(),
        progress(total_tasks=2, overdue_tasks=1),
    )

    assert result.recommendation.risk == "high"


@pytest.mark.parametrize(
    "status",
    ["completed", "cancelled"],
)
def test_closed_project(status):

    result = service.plan_project(
        project(status=status),
        progress(),
    )

    assert result.recommendation.risk == "low"

    assert "closed" in result.recommendation.summary


def test_project_context_excludes_private_data():

    context = service.project_context(
        project(),
        progress(),
    )

    assert "CONFIDENTIAL" not in str(context)
    assert "name" not in context
    assert "description" not in context
    assert "id" not in context


def test_external_requires_server_permission():

    result = service.analyze_lead(
        lead(),
        requested=True,
    )

    assert result.source == "rules"


def test_external_requires_request_permission(monkeypatch):

    monkeypatch.setenv(
        "AI_BUSINESS_EXTERNAL_ENABLED",
        "true",
    )

    result = service.analyze_lead(
        lead(),
        requested=False,
    )

    assert result.source == "rules"


def test_successful_ai_recommendation(monkeypatch):

    monkeypatch.setenv(
        "AI_BUSINESS_EXTERNAL_ENABLED",
        "true",
    )

    valid = service.rule_lead(
        service.lead_context(lead())
    )

    def generate(**kwargs):

        assert "CONFIDENTIAL" not in kwargs["user_input"]
        assert "private@example.com" not in kwargs["user_input"]

        return AIResult(
            status="success",
            text=valid.model_dump_json(),
        )

    monkeypatch.setattr(
        service,
        "generate_text",
        generate,
    )

    result = service.analyze_lead(
        lead(),
        requested=True,
    )

    assert result.source == "ai"
    assert result.requires_human_review


@pytest.mark.parametrize(
    "text",
    [
        "not JSON",
        "{}",
        '{"risk":"unknown"}',
        '{"summary":"test","risk":"low","next_actions":[]}',
    ],
)
def test_invalid_ai_response_fallback(
    monkeypatch,
    text,
):

    monkeypatch.setenv(
        "AI_BUSINESS_EXTERNAL_ENABLED",
        "true",
    )

    monkeypatch.setattr(
        service,
        "generate_text",
        lambda **kwargs: AIResult(
            status="success",
            text=text,
        ),
    )

    result = service.analyze_lead(
        lead(),
        requested=True,
    )

    assert result.source == "rules"


@pytest.mark.parametrize(
    "status",
    [
        "disabled",
        "busy",
        "rate_limited",
        "timeout",
        "provider_error",
        "refused",
    ],
)
def test_provider_failure_fallback(
    monkeypatch,
    status,
):

    monkeypatch.setenv(
        "AI_BUSINESS_EXTERNAL_ENABLED",
        "true",
    )

    monkeypatch.setattr(
        service,
        "generate_text",
        lambda **kwargs: AIResult(status=status),
    )

    result = service.plan_project(
        project(),
        progress(),
        requested=True,
    )

    assert result.source == "rules"


def test_request_rejects_extra_fields():

    with pytest.raises(ValidationError):

        AIRequest(
            use_external_ai=False,
            system_prompt="Unauthorized instructions",
        )


def test_request_rejects_nonboolean():

    with pytest.raises(ValidationError):

        AIRequest(use_external_ai="yes")


def test_recommendations_reject_extra_fields():

    with pytest.raises(ValidationError):

        LeadAdvice(
            summary="Review opportunity.",
            risk="low",
            next_actions=["Review lead."],
            qualification="unassessed",
            suggested_priority="medium",
            automatic_update=True,
        )


def test_advice_does_not_change_records():

    item = lead()

    before = vars(item).copy()

    service.analyze_lead(item)

    assert vars(item) == before


def test_new_ai_routes_registered():

    from app.main import app

    paths = app.openapi()["paths"]

    assert "post" in paths[
        "/api/v1/admin/ai/crm/leads/{lead_id}/analyze"
    ]

    assert "post" in paths[
        "/api/v1/admin/ai/projects/{project_id}/plan"
    ]


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/admin/ai/crm/leads/",
        "/api/v1/admin/ai/projects/",
    ],
)
def test_ai_endpoints_require_authentication(path):

    from fastapi.testclient import TestClient

    from app.main import app

    suffix = (
        "/analyze" if "leads" in path else "/plan"
    )

    client = TestClient(app)

    response = client.post(
        path + str(uuid4()) + suffix,
        json={"use_external_ai": False},
    )

    assert response.status_code == 401
