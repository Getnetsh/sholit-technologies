"""Privacy-minimized security and AI audit helpers."""

import logging

from functools import wraps

from fastapi import HTTPException

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import inquiries

from app.audit_service import record_event


logger = logging.getLogger(__name__)


def record_independent(
    *,
    category,
    action,
    entity_type,
    entity_id=None,
    principal=None,
    actor_role=None,
    outcome="success",
):

    try:

        with Session(inquiries.engine) as session:

            with session.begin():

                record_event(
                    session,
                    category=category,
                    action=action,
                    entity_type=entity_type,
                    entity_id=entity_id,
                    principal=principal,
                    actor_role=actor_role,
                    outcome=outcome,
                )

        return True

    except (SQLAlchemyError, ValueError):

        logger.warning(
            "Audit event persistence failed."
        )

        return False


def audit_authentication(function):

    @wraps(function)
    def wrapped(credentials, *args, **kwargs):

        try:

            return function(credentials, *args, **kwargs)

        except HTTPException as error:

            if error.status_code in {401, 403, 503}:

                record_independent(
                    category="authentication",
                    action="access_requested",
                    entity_type="session",
                    actor_role="unknown",
                    outcome=(
                        "failure"
                        if error.status_code == 503
                        else "denied"
                    ),
                )

            raise

    return wrapped


def record_denied_access():

    return record_independent(
        category="security",
        action="access_requested",
        entity_type="system",
        actor_role="unknown",
        outcome="denied",
    )


def record_ai_completion(
    principal,
    entity_type,
    entity_id=None,
):

    return record_independent(
        category="ai",
        action="analysis_completed",
        entity_type=entity_type,
        entity_id=entity_id,
        principal=principal,
    )
