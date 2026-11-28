from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crm_models import Customer, Lead, LeadActivity
from app.inquiries import Submission
from app.audit_service import record_event


CRM_INQUIRY_KINDS = frozenset({"contact", "project"})


def capture_submission(
    session: Session,
    submission: Submission,
) -> Lead | None:
    """
    Convert a website inquiry into a CRM lead.

    The caller owns the database transaction.
    This function never commits independently.
    """

    if submission.kind not in CRM_INQUIRY_KINDS:
        return None

    session.flush()

    existing = session.scalar(
        select(Lead).where(
            Lead.submission_id == submission.id
        )
    )

    if existing is not None:
        return existing

    details = submission.details

    customer = Customer(
        name=details["name"],
        email=details["email"],
        company=details.get("company"),
        telephone=details.get("telephone"),
    )

    session.add(customer)
    session.flush()

    if submission.kind == "contact":
        title = details.get("subject") or "Website contact"
    else:
        title = details.get("project_type") or "Project inquiry"

    lead = Lead(
        submission_id=submission.id,
        customer_id=customer.id,
        title=title[:160],
        status="new",
        priority="medium",
        assigned_to=None,
        next_follow_up_at=None,
    )

    session.add(lead)
    session.flush()

    activity = LeadActivity(
        lead_id=lead.id,
        actor_id=None,
        activity_type="created",
        description=(
            "Lead automatically created from a website "
            f"{submission.kind} submission."
        ),
    )

    session.add(activity)
    session.flush()

    record_event(
        session,
        category='crm',
        action='created',
        entity_type='customer',
        entity_id=customer.id,
        actor_role='system',
    )
    record_event(
        session,
        category='crm',
        action='created',
        entity_type='lead',
        entity_id=lead.id,
        actor_role='system',
    )
    session.flush()
    return lead
