from datetime import datetime, timedelta, timezone

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import admin, analytics, inquiries
from app.content import Entry
from app.main import app


PATH = "/api/v1/admin/analytics"


@pytest.fixture
def database(monkeypatch):
    engine = create_engine(
        "sqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )

    monkeypatch.setattr(inquiries, "engine", engine)

    inquiries.Base.metadata.create_all(engine)

    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def client(database, monkeypatch):
    monkeypatch.setenv(
        "SUPABASE_URL",
        "https://auth.example.com",
    )

    monkeypatch.setenv(
        "SUPABASE_PUBLISHABLE_KEY",
        "test-key",
    )

    def get_user(url, *, headers, timeout):
        token = headers["Authorization"].removeprefix(
            "Bearer "
        )

        request = httpx.Request("GET", url)

        if token in {"expired", "invalid"}:
            return httpx.Response(
                401,
                request=request,
            )

        if token == "unavailable":
            raise httpx.ConnectError(
                "Authentication unavailable",
                request=request,
            )

        metadata = (
            {}
            if token == "no_role"
            else {"sholit_role": token}
        )

        return httpx.Response(
            200,
            json={
                "id": "12345678-1234-4234-8234-123456789abc", "app_metadata": metadata,
                "user_metadata": {
                    "sholit_role": "super_admin"
                },
            },
            request=request,
        )

    monkeypatch.setattr(admin.httpx, "get", get_user)

    with TestClient(app) as test_client:
        yield test_client


def auth(role):
    return {"Authorization": f"Bearer {role}"}


def test_missing_token(client):
    response = client.get(PATH)

    assert response.status_code == 401


@pytest.mark.parametrize("token", ["expired", "invalid"])
def test_invalid_token(client, token):
    response = client.get(PATH, headers=auth(token))

    assert response.status_code == 401


@pytest.mark.parametrize(
    "role",
    [
        "super_admin",
        "admin",
    ],
)
def test_authorized_roles(client, role):
    response = client.get(PATH, headers=auth(role))

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize(
    "role",
    [
        "support_manager",
        "hr_manager",
        "content_editor",
        "customer",
        "employee",
        "unknown",
        "no_role",
    ],
)
def test_unauthorized_roles(client, role):
    response = client.get(PATH, headers=auth(role))

    assert response.status_code == 403
    assert "totals" not in response.json()


def test_authentication_provider_unavailable(client):
    response = client.get(
        PATH,
        headers=auth("unavailable"),
    )

    assert response.status_code == 503


def test_empty_database(client):
    response = client.get(
        PATH,
        headers=auth("admin"),
    )

    assert response.status_code == 200

    data = response.json()

    assert all(
        value == 0
        for value in data["totals"].values()
    )

    assert len(data["daily_activity"]) == 30
    assert len(data["monthly_activity"]) == 12
    assert data["timezone"] == "UTC"


def test_database_wide_aggregation(database):
    now = datetime(
        2026, 11, 28, 12, 0,
        tzinfo=timezone.utc,
    )

    with Session(database) as session:
        for kind, timestamp in [
            ("contact", now),
            ("project", now - timedelta(days=2)),
            ("application", now),
            ("contact", now - timedelta(days=400)),
            ("contact", now + timedelta(days=1)),
            ("unknown", now),
        ]:
            session.add(
                inquiries.Submission(
                    kind=kind,
                    created_at=timestamp,
                    details={
                        "email": "private@example.com"
                    },
                )
            )

        for kind, slug, published in [
            ("projects", "project-one", True),
            ("insights", "article-one", True),
            ("careers", "job-one", True),
            ("projects", "draft-project", False),
        ]:
            session.add(
                Entry(
                    kind=kind,
                    slug=slug,
                    title="Test content",
                    summary="Test summary",
                    body="Test body",
                    published=published,
                    updated_at=now,
                )
            )

        session.commit()

        result = analytics.build_analytics(
            session,
            now,
        )

    assert result.totals.inquiries == 3
    assert result.totals.contact_messages == 2
    assert result.totals.project_requests == 1
    assert result.totals.job_applications == 1
    assert result.totals.published_projects == 1
    assert result.totals.published_articles == 1
    assert result.totals.active_vacancies == 1

    assert len(result.daily_activity) == 30
    assert len(result.monthly_activity) == 12

    assert sum(
        item.inquiries
        for item in result.daily_activity
    ) == 2

    assert sum(
        item.inquiries
        for item in result.monthly_activity
    ) == 2

    assert "private@example.com" not in (
        result.model_dump_json()
    )

    days = [
        item.period
        for item in result.daily_activity
    ]

    months = [
        item.period
        for item in result.monthly_activity
    ]

    assert days == sorted(set(days))
    assert months == sorted(set(months))
    assert days[-1] == now.date()
    assert months[-1] == now.date().replace(day=1)


def test_database_unavailable(client, monkeypatch):
    def fail(*args, **kwargs):
        raise SQLAlchemyError("Internal storage failure")

    monkeypatch.setattr(
        analytics,
        "build_analytics",
        fail,
    )

    response = client.get(
        PATH,
        headers=auth("admin"),
    )

    assert response.status_code == 503

    assert response.json() == {
        "detail": "Analytics storage is currently unavailable."
    }

    assert "Internal storage failure" not in response.text
