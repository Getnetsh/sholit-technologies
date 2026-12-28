import logging
import os
from typing import Literal
from uuid import UUID

from app import email_service, email_templates

logger = logging.getLogger(__name__)
InquiryKind = Literal["contact", "project"]
LABELS = {"contact": "contact message", "project": "project inquiry"}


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


def notify_application_staff(reference: UUID) -> None:
    recipient = os.getenv("SHOLIT_NOTIFICATION_TO", "").strip()
    if not (recipient and email_service.configured()):
        return
    email = email_templates.render("staff_application_alert", {"reference": reference})
    email_service.send_quietly(recipient, email, idempotency_key=f"sholit-application-staff-{reference}")


def confirm_application(reference: UUID, address: str, job_title: str) -> None:
    if not email_service.configured():
        return
    email = email_templates.render("application_receipt", {"reference": reference, "job_title": job_title})
    email_service.send_quietly(address, email, idempotency_key=f"sholit-application-receipt-{reference}")


def send_application_decision(
    reference: UUID, address: str, job_title: str, outcome: Literal["accepted", "declined"],
) -> bool:
    email = email_templates.render("application_decision", {
        "reference": reference, "job_title": job_title, "outcome": outcome,
    })
    sent = email_service.send_quietly(address, email, idempotency_key=f"sholit-application-decision-{reference}")
    if not sent:
        logger.warning("Could not send application decision for reference %s", reference)
    return sent
