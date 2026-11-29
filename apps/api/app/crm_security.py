from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, ConfigDict

from app.admin import bearer, verified_user
from app.audit_security import record_denied_access


CRM_READ_ROLES = frozenset({
    "super_admin",
    "admin",
    "support_manager",
})

CRM_WRITE_ROLES = frozenset({
    "super_admin",
    "admin",
    "support_manager",
})

CRM_ASSIGNMENT_ROLES = frozenset({
    "super_admin",
    "admin",
})


class CRMPrincipal(BaseModel):
    model_config = ConfigDict(frozen=True)

    user_id: UUID
    role: str


def verified_crm_principal(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer),
    ],
) -> CRMPrincipal:
    user = verified_user(credentials)

    metadata = user.get("app_metadata")

    role = (
        metadata.get("sholit_role")
        if isinstance(metadata, dict)
        else None
    )

    if not isinstance(role, str):
        raise HTTPException(
            403,
            "Your account does not have CRM access.",
        )

    if role not in CRM_READ_ROLES:
        record_denied_access()
        raise HTTPException(
            403,
            "Your role does not allow CRM access.",
        )

    user_id = user.get("id")

    try:
        if not isinstance(user_id, str):
            raise ValueError("Invalid user identifier.")

        identity = UUID(user_id)

    except ValueError:
        raise HTTPException(
            503,
            "Staff identity could not be verified.",
        ) from None

    return CRMPrincipal(
        user_id=identity,
        role=role,
    )


def require_crm_read(
    principal: Annotated[
        CRMPrincipal,
        Depends(verified_crm_principal),
    ],
) -> CRMPrincipal:
    if principal.role not in CRM_READ_ROLES:
        raise HTTPException(
            403,
            "Your role does not allow CRM access.",
        )

    return principal


def require_crm_write(
    principal: Annotated[
        CRMPrincipal,
        Depends(verified_crm_principal),
    ],
) -> CRMPrincipal:
    if principal.role not in CRM_WRITE_ROLES:
        raise HTTPException(
            403,
            "Your role does not allow CRM modifications.",
        )

    return principal


def require_crm_assignment(
    principal: Annotated[
        CRMPrincipal,
        Depends(verified_crm_principal),
    ],
) -> CRMPrincipal:
    if principal.role not in CRM_ASSIGNMENT_ROLES:
        raise HTTPException(
            403,
            "Your role does not allow staff assignments.",
        )

    return principal
