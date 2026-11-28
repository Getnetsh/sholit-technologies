"""Transactional, privacy-minimized audit event recording."""

from contextvars import ContextVar
from uuid import UUID, uuid4

from sqlalchemy.orm import Session

from app.audit_models import (
    AuditEvent,
    AUDIT_ACTIONS,
    AUDIT_CATEGORIES,
    AUDIT_ENTITY_TYPES,
    AUDIT_OUTCOMES,
    AUDIT_ROLES,
)


request_identity: ContextVar[UUID | None] = ContextVar(
    "audit_request_identity",
    default=None,
)

IDENTIFIED_ROLES = frozenset(AUDIT_ROLES) - {
    "anonymous", "system", "unknown"
}


def record_event(
    session: Session,
    *,
    category: str,
    action: str,
    entity_type: str,
    entity_id: UUID | None = None,
    principal=None,
    actor_role: str | None = None,
    outcome: str = "success",
    request_id: UUID | None = None,
) -> AuditEvent:
    """Append an event without committing the caller transaction."""

    if category not in AUDIT_CATEGORIES:
        raise ValueError("Invalid audit category.")

    if action not in AUDIT_ACTIONS:
        raise ValueError("Invalid audit action.")

    if entity_type not in AUDIT_ENTITY_TYPES:
        raise ValueError("Invalid audit entity type.")

    if outcome not in AUDIT_OUTCOMES:
        raise ValueError("Invalid audit outcome.")

    if entity_id is not None and not isinstance(entity_id, UUID):
        raise ValueError("Invalid audit entity identifier.")

    if request_id is not None and not isinstance(request_id, UUID):
        raise ValueError("Invalid audit request identifier.")

    if principal is not None:

        if actor_role is not None:
            raise ValueError("Conflicting audit actor.")

        role = principal.role
        actor_id = principal.user_id

        if (
            role not in IDENTIFIED_ROLES
            or not isinstance(actor_id, UUID)
        ):
            raise ValueError("Invalid audit principal.")

    else:

        role = actor_role or "system"
        actor_id = None

        if role not in {"system", "anonymous", "unknown"}:
            raise ValueError("Invalid unidentified actor.")

    correlation = (
        request_id
        or request_identity.get()
        or session.info.setdefault("audit_request_id", uuid4())
    )

    event = AuditEvent(
        actor_id=actor_id,
        actor_role=role,
        category=category,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        outcome=outcome,
        request_id=correlation,
    )

    session.add(event)

    return event
