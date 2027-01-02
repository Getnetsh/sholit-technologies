import logging
import os
from typing import Literal
from uuid import UUID

from app import email_service, email_templates

logger = logging.getLogger(__name__)
InquiryKind = Literal["contact", "project"]
LABELS = {"contact": "contact message", "project": "project inquiry"}
APPLICATION_EMAIL_ADDRESS = "info@sholit.com"
APPLICATION_FROM_ADDRESS = f"Sholit Technologies <{APPLICATION_EMAIL_ADDRESS}>"


def application_staff_recipient() -> str:
    """Resolve the staff mailbox for job application alerts (defaults to info@sholit.com)."""
    return (
        os.getenv("SHOLIT_APPLICATION_NOTIFICATION_TO", "").strip()
        or os.getenv("SHOLIT_NOTIFICATION_TO", "").strip()
        or APPLICATION_EMAIL_ADDRESS
    )


def notify_staff(kind: InquiryKind, reference: UUID) -> None:
    """Send a reference-only alert after an inquiry is committed (no visitor details leave the inbox)."""
    recipient = os.getenv("SHOLIT_NOTIFICATION_TO", "").strip()
    if not (recipient and email_service.configured()):
        return
    email = email_templates.render("staff_inquiry_alert", {
        "reference": reference, "topic": LABELS[kind], "url": f"{email_templates.SITE}/admin"})
    if not email_service.send_quietly(recipient, email, idempotency_key=f"sholit-inquiry-{reference}"):
        logger.warning("Could not send inquiry notification for reference %s", reference)


def notify_staff_inquiry_reply(reference: UUID, resend_email_id: str) -> None:
    recipient = os.getenv("SHOLIT_NOTIFICATION_TO", "").strip()
    if not (recipient and email_service.configured()):
        return
    email = email_templates.inquiry_reply_received(reference=str(reference))
    if not email_service.send_quietly(
        recipient,
        email,
        idempotency_key=f"sholit-inquiry-reply-{resend_email_id}",
        tag="inquiry-reply-alert",
    ):
        logger.warning("Could not send inquiry reply notification for reference %s", reference)


def confirm_to_visitor(kind: InquiryKind, reference: UUID, name: str, address: str) -> None:
    """Tell the visitor their message arrived, with a short reference they can quote."""
    if not email_service.configured():
        return
    email = email_templates.render("inquiry_receipt", {
        "name": name.split()[0] if name.strip() else "", "reference": str(reference).split("-")[0].upper(),
        "topic": LABELS[kind]})
    email_service.send_quietly(address, email, idempotency_key=f"sholit-receipt-{reference}")


def notify_application_staff(
    reference: UUID,
    *,
    reference_code: str | None = None,
    job_title: str | None = None,
    applicant_name: str | None = None,
) -> None:
    recipient = application_staff_recipient()
    if not (recipient and email_service.configured()):
        return
    display_ref = reference_code or str(reference)
    email = email_templates.render(
        "staff_application_alert",
        {
            "reference": display_ref,
            "submission_id": str(reference),
            "job_title": job_title or "",
            "applicant_name": applicant_name or "",
        },
    )
    email_service.send_quietly(
        recipient,
        email,
        idempotency_key=f"sholit-application-staff-{reference}",
        from_address_override=APPLICATION_FROM_ADDRESS,
        reply_to_override=APPLICATION_EMAIL_ADDRESS,
        tag="application-staff-alert",
    )


def confirm_application(
    reference: UUID,
    address: str,
    job_title: str,
    *,
    reference_code: str | None = None,
    applicant_name: str | None = None,
) -> None:
    if not email_service.configured():
        return
    display_ref = reference_code or str(reference)
    email = email_templates.render(
        "application_receipt",
        {
            "reference": display_ref,
            "job_title": job_title,
            "applicant_name": applicant_name or "",
        },
    )
    email_service.send_quietly(
        address,
        email,
        idempotency_key=f"sholit-application-receipt-{reference}",
        from_address_override=APPLICATION_FROM_ADDRESS,
        reply_to_override=APPLICATION_EMAIL_ADDRESS,
        tag="application-receipt",
    )


def _lookup_reference_code(reference: UUID) -> str | None:
    try:
        from sqlalchemy.exc import SQLAlchemyError
        from sqlalchemy.orm import Session

        from app import inquiries

        with Session(inquiries.engine) as session:
            row = session.get(inquiries.Submission, reference)
            if row is None:
                return None
            if row.reference_code:
                return row.reference_code
            details = row.details if isinstance(row.details, dict) else {}
            code = details.get("reference_code")
            return code.strip() if isinstance(code, str) and code.strip() else None
    except (SQLAlchemyError, ValueError, TypeError):
        return None


def send_application_decision(
    reference: UUID,
    address: str,
    job_title: str,
    outcome: Literal["accepted", "declined"],
    *,
    reference_code: str | None = None,
) -> bool:
    display_ref = reference_code or _lookup_reference_code(reference) or str(reference)
    email = email_templates.render(
        "application_decision",
        {
            "reference": display_ref,
            "job_title": job_title,
            "outcome": outcome,
        },
    )
    sent = email_service.send_quietly(
        address,
        email,
        idempotency_key=f"sholit-application-decision-{reference}",
        from_address_override=APPLICATION_FROM_ADDRESS,
        reply_to_override=APPLICATION_EMAIL_ADDRESS,
        tag="application-decision",
    )
    if not sent:
        logger.warning("Could not send application decision for reference %s", display_ref)
    return sent
