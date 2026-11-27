import logging
import os
from typing import Literal
from uuid import UUID

import httpx

logger = logging.getLogger(__name__)
InquiryKind = Literal["contact", "project"]


def notify_staff(kind: InquiryKind, reference: UUID) -> None:
    """Send a reference-only alert after an inquiry is committed."""
    key = os.getenv("RESEND_API_KEY", "").strip()
    sender = os.getenv("SHOLIT_NOTIFICATION_FROM", "").strip()
    recipient = os.getenv("SHOLIT_NOTIFICATION_TO", "").strip()
    if not (key and sender and recipient):
        return

    label = "contact message" if kind == "contact" else "project inquiry"
    try:
        response = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {key}", "Idempotency-Key": f"sholit-inquiry-{reference}"},
            json={
                "from": sender,
                "to": [recipient],
                "subject": f"Sholit received a new {label}",
                "text": f"Open the Sholit staff inbox to review the new {label}.\nReference: {reference}",
            },
            timeout=5,
        )
        response.raise_for_status()
    except httpx.HTTPError:
        logger.warning("Could not send inquiry notification for reference %s", reference)
