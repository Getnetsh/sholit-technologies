from datetime import date, datetime, timedelta, timezone

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import Date, cast, func, or_, select
from sqlalchemy.orm import Session

from app import inquiries
from app.admin import bearer, verified_role
from app.content import Entry


class AnalyticsTotals(BaseModel):
    """Database-wide business metrics."""

    inquiries: int = Field(ge=0)
    contact_messages: int = Field(ge=0)
    project_requests: int = Field(ge=0)
    job_applications: int = Field(ge=0)
    published_projects: int = Field(ge=0)
    published_articles: int = Field(ge=0)
    active_vacancies: int = Field(ge=0)


class AnalyticsActivity(BaseModel):
    """Business activity within a calendar period."""

    period: date
    inquiries: int = Field(ge=0)
    contact_messages: int = Field(ge=0)
    project_requests: int = Field(ge=0)
    job_applications: int = Field(ge=0)


class AnalyticsResponse(BaseModel):
    """Complete administration analytics response."""

    totals: AnalyticsTotals

    daily_activity: list[AnalyticsActivity] = Field(
        min_length=30,
        max_length=30,
    )

    monthly_activity: list[AnalyticsActivity] = Field(
        min_length=12,
        max_length=12,
    )

    generated_at: datetime
    timezone: str = "UTC"
SUBMISSION_KINDS = ("contact", "project", "application")


def month_offset(value: date, offset: int) -> date:
    """Return the first day of a relative calendar month."""
    month_index = value.year * 12 + value.month - 1 + offset
    year, month = divmod(month_index, 12)
    return date(year, month + 1, 1)


def activity_record(
    period: date,
    counts: dict[str, int],
) -> AnalyticsActivity:
    contact = counts.get("contact", 0)
    project = counts.get("project", 0)

    return AnalyticsActivity(
        period=period,
        inquiries=contact + project,
        contact_messages=contact,
        project_requests=project,
        job_applications=counts.get("application", 0),
    )


def build_analytics(
    session: Session,
    now: datetime | None = None,
) -> AnalyticsResponse:
    """Retrieve business analytics without loading private record details."""

    generated_at = now or datetime.now(timezone.utc)

    if generated_at.tzinfo is None:
        raise ValueError("Analytics requires a timezone-aware datetime.")

    generated_at = generated_at.astimezone(timezone.utc)
    today = generated_at.date()

    submission = inquiries.Submission

    # Database-wide submission totals.
    submission_rows = session.execute(
        select(
            submission.kind,
            func.count(submission.id),
        )
        .where(
            submission.kind.in_(SUBMISSION_KINDS),
            submission.created_at <= generated_at,
        )
        .group_by(submission.kind)
    ).all()

    submission_counts = {
        kind: int(count)
        for kind, count in submission_rows
    }

    # Published database content only.
    content_rows = session.execute(
        select(
            Entry.kind,
            func.count(Entry.slug),
        )
        .where(
            Entry.published.is_(True),
            Entry.kind.in_(("projects", "insights", "careers")),
            # Concept cards are illustrations, not delivered projects.
            or_(Entry.section.is_(None), Entry.section != "concept"),
        )
        .group_by(Entry.kind)
    ).all()

    content_counts = {
        kind: int(count)
        for kind, count in content_rows
    }

    contact_count = submission_counts.get("contact", 0)
    project_count = submission_counts.get("project", 0)

    totals = AnalyticsTotals(
        inquiries=contact_count + project_count,
        contact_messages=contact_count,
        project_requests=project_count,
        job_applications=submission_counts.get("application", 0),
        published_projects=content_counts.get("projects", 0),
        published_articles=content_counts.get("insights", 0),
        active_vacancies=content_counts.get("careers", 0),
    )

    # Calendar reporting windows.
    first_day = today - timedelta(days=29)
    first_month = month_offset(today, -11)

    window_start = datetime.combine(
        min(first_day, first_month),
        datetime.min.time(),
        tzinfo=timezone.utc,
    )

    dialect = session.get_bind().dialect.name

    # PostgreSQL and SQLite use different date functions.
    if dialect == "postgresql":
        day_expression = cast(
            func.timezone("UTC", submission.created_at),
            Date,
        )
    elif dialect == "sqlite":
        day_expression = func.date(submission.created_at)
    else:
        raise RuntimeError("Unsupported analytics database dialect.")

    activity_rows = session.execute(
        select(
            day_expression.label("activity_day"),
            submission.kind,
            func.count(submission.id),
        )
        .where(
            submission.kind.in_(SUBMISSION_KINDS),
            submission.created_at >= window_start,
            submission.created_at <= generated_at,
        )
        .group_by(day_expression, submission.kind)
    ).all()

    daily_counts: dict[date, dict[str, int]] = {}
    monthly_counts: dict[date, dict[str, int]] = {}

    for activity_day, kind, count in activity_rows:
        if isinstance(activity_day, str):
            activity_day = date.fromisoformat(activity_day)

        month = activity_day.replace(day=1)

        daily_bucket = daily_counts.setdefault(activity_day, {})
        monthly_bucket = monthly_counts.setdefault(month, {})

        daily_bucket[kind] = daily_bucket.get(kind, 0) + int(count)
        monthly_bucket[kind] = monthly_bucket.get(kind, 0) + int(count)

    daily_activity = [
        activity_record(
            first_day + timedelta(days=index),
            daily_counts.get(
                first_day + timedelta(days=index),
                {},
            ),
        )
        for index in range(30)
    ]

    monthly_activity = [
        activity_record(
            month_offset(first_month, index),
            monthly_counts.get(
                month_offset(first_month, index),
                {},
            ),
        )
        for index in range(12)
    ]

    return AnalyticsResponse(
        totals=totals,
        daily_activity=daily_activity,
        monthly_activity=monthly_activity,
        generated_at=generated_at,
    )


router = APIRouter(
    prefix="/api/v1/admin",
    tags=["administration analytics"],
)

ANALYTICS_ROLES = {"super_admin", "admin"}


def require_analytics_access(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer),
    ],
) -> None:
    """Restrict company-wide analytics to authorized administrators."""

    role = verified_role(credentials)

    if role not in ANALYTICS_ROLES:
        raise HTTPException(
            status_code=403,
            detail="Your role does not allow analytics access.",
        )


@router.get(
    "/analytics",
    response_model=AnalyticsResponse,
    dependencies=[Depends(require_analytics_access)],
)
def get_analytics(response: Response) -> AnalyticsResponse:
    """Return aggregated business statistics."""

    response.headers["Cache-Control"] = "no-store"

    try:
        with Session(inquiries.engine) as session:
            return build_analytics(session)

    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Analytics storage is currently unavailable.",
        ) from None
