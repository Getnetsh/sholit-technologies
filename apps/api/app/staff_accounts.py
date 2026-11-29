"""Staff account administration backed by Supabase Auth.

Super administrators can invite staff with any role. Administrators can invite and
manage staff below the administrator level. Nobody can change their own role, which
keeps at least one super administrator able to manage access.

Invitations are sent by Supabase: the invited person chooses their own password from
the emailed link, so administrators never handle another person's password.
"""

import argparse
import os
import re
import sys
from datetime import datetime
from types import SimpleNamespace
from typing import Annotated, Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, field_validator
from sqlalchemy.orm import Session

from app import inquiries
from app.admin import bearer, verified_user
from app.audit_service import record_event

router = APIRouter(prefix="/api/v1/admin/staff", tags=["staff accounts"])

StaffRole = Literal["super_admin", "admin", "support_manager", "content_editor", "hr_manager", "employee"]
STAFF_ROLES: tuple[str, ...] = StaffRole.__args__  # type: ignore[attr-defined]
PRIVILEGED_ROLES = frozenset({"super_admin", "admin"})
EMAIL_PATTERN = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,189}\.[^@\s]{2,63}$")


class StaffAccount(BaseModel):
    id: UUID
    email: str
    role: StaffRole
    status: Literal["invited", "active"]
    last_sign_in_at: datetime | None
    created_at: datetime | None
    is_self: bool


class StaffPage(BaseModel):
    items: list[StaffAccount]
    viewer_role: StaffRole
    assignable_roles: list[StaffRole]


class StaffInvite(BaseModel):
    email: str
    role: StaffRole

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        email = value.strip().lower()
        if len(email) > 254 or EMAIL_PATTERN.fullmatch(email) is None:
            raise ValueError("Enter a valid email address.")
        return email


class StaffRoleChange(BaseModel):
    role: StaffRole | None


def assignable_roles(viewer_role: str) -> list[str]:
    if viewer_role == "super_admin":
        return list(STAFF_ROLES)
    if viewer_role == "admin":
        return [role for role in STAFF_ROLES if role not in PRIVILEGED_ROLES]
    return []


def staff_manager(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> dict:
    user = verified_user(credentials)
    metadata = user.get("app_metadata")
    role = metadata.get("sholit_role") if isinstance(metadata, dict) else None
    if role not in PRIVILEGED_ROLES:
        raise HTTPException(403, "Only administrators can manage staff accounts.")
    return {"id": user["id"], "role": role}


def supabase_admin(method: str, path: str, **kwargs) -> httpx.Response:
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url.startswith("https://") or not key:
        raise HTTPException(503, "Staff account management is not configured on the server.")
    try:
        return httpx.request(
            method,
            f"{url}{path}",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
            timeout=8,
            **kwargs,
        )
    except httpx.HTTPError:
        raise HTTPException(503, "The account service is unavailable.") from None


def account_from_user(user: dict, viewer_id: str) -> StaffAccount | None:
    metadata = user.get("app_metadata")
    role = metadata.get("sholit_role") if isinstance(metadata, dict) else None
    if role not in STAFF_ROLES or not isinstance(user.get("email"), str):
        return None
    try:
        identity = UUID(str(user.get("id")))
    except ValueError:
        return None
    signed_in = user.get("last_sign_in_at")
    return StaffAccount(
        id=identity,
        email=user["email"],
        role=role,
        status="active" if signed_in else "invited",
        last_sign_in_at=signed_in,
        created_at=user.get("created_at"),
        is_self=str(identity) == viewer_id,
    )


def fetch_user(user_id: UUID) -> dict:
    response = supabase_admin("GET", f"/auth/v1/admin/users/{user_id}")
    if response.status_code == 404:
        raise HTTPException(404, "Staff account not found.")
    if not response.is_success:
        raise HTTPException(503, "The account service is unavailable.")
    user = response.json()
    if not isinstance(user, dict):
        raise HTTPException(503, "The account service is unavailable.")
    return user


def set_role(user_id: UUID, role: str | None) -> dict:
    response = supabase_admin(
        "PUT",
        f"/auth/v1/admin/users/{user_id}",
        json={"app_metadata": {"sholit_role": role}},
    )
    if not response.is_success:
        raise HTTPException(503, "The staff role could not be saved.")
    return response.json()


def invite_user(email: str, role: str) -> dict:
    site = os.getenv("SHOLIT_SITE_URL", "http://localhost:3000").rstrip("/")
    response = supabase_admin(
        "POST",
        "/auth/v1/invite",
        params={"redirect_to": f"{site}/admin/reset-password"},
        json={"email": email},
    )
    if response.status_code == 422:
        raise HTTPException(409, "An account with this email already exists.")
    if response.status_code == 429:
        raise HTTPException(429, "Too many invitations were sent. Try again later.")
    if not response.is_success:
        raise HTTPException(503, "The invitation could not be sent.")
    user = response.json()
    try:
        user_id = UUID(str(user.get("id")))
    except (AttributeError, ValueError):
        raise HTTPException(503, "The invitation could not be sent.") from None
    return set_role(user_id, role)


def audit(action: str, user_id: UUID, actor: dict | None) -> None:
    principal = SimpleNamespace(role=actor["role"], user_id=UUID(actor["id"])) if actor else None
    try:
        with Session(inquiries.engine) as session:
            record_event(
                session,
                category="administration",
                action=action,
                entity_type="account",
                entity_id=user_id,
                principal=principal,
            )
            session.commit()
    except Exception:  # Account changes already happened in Supabase; never fail the response.
        pass


@router.get("", response_model=StaffPage)
def list_staff(response: Response, viewer: Annotated[dict, Depends(staff_manager)]) -> StaffPage:
    response.headers["Cache-Control"] = "no-store"
    result = supabase_admin("GET", "/auth/v1/admin/users", params={"page": 1, "per_page": 1000})
    if not result.is_success:
        raise HTTPException(503, "The account service is unavailable.")
    body = result.json()
    users = body.get("users", []) if isinstance(body, dict) else []
    accounts = [account for user in users if isinstance(user, dict) and (account := account_from_user(user, viewer["id"]))]
    order = {role: index for index, role in enumerate(STAFF_ROLES)}
    accounts.sort(key=lambda account: (order[account.role], account.email))
    return StaffPage(items=accounts, viewer_role=viewer["role"], assignable_roles=assignable_roles(viewer["role"]))


@router.post("", response_model=StaffAccount, status_code=201)
def create_staff(invite: StaffInvite, viewer: Annotated[dict, Depends(staff_manager)]) -> StaffAccount:
    if invite.role not in assignable_roles(viewer["role"]):
        raise HTTPException(403, "Only a super administrator can grant administrator access.")
    user = invite_user(invite.email, invite.role)
    account = account_from_user(user, viewer["id"])
    if account is None:
        raise HTTPException(503, "The invitation could not be confirmed.")
    audit("created", account.id, viewer)
    return account


@router.patch("/{user_id}", response_model=StaffAccount | None)
def change_staff_role(
    user_id: UUID,
    change: StaffRoleChange,
    viewer: Annotated[dict, Depends(staff_manager)],
) -> StaffAccount | None:
    if str(user_id) == viewer["id"]:
        raise HTTPException(403, "You cannot change your own role.")
    current = fetch_user(user_id)
    metadata = current.get("app_metadata")
    current_role = metadata.get("sholit_role") if isinstance(metadata, dict) else None
    allowed = assignable_roles(viewer["role"])
    if current_role in PRIVILEGED_ROLES and viewer["role"] != "super_admin":
        raise HTTPException(403, "Only a super administrator can change administrator access.")
    if change.role is not None and change.role not in allowed:
        raise HTTPException(403, "Only a super administrator can grant administrator access.")
    updated = set_role(user_id, change.role)
    audit("role_changed", user_id, viewer)
    return account_from_user(updated, viewer["id"]) if change.role else None


def main(argv: list[str] | None = None) -> int:
    """Invite the first staff account from the server, e.g. a bootstrap super administrator."""
    parser = argparse.ArgumentParser(description="Invite a Sholit staff account.")
    parser.add_argument("email")
    parser.add_argument("role", choices=STAFF_ROLES)
    args = parser.parse_args(argv)
    try:
        invite = StaffInvite(email=args.email, role=args.role)
        user = invite_user(invite.email, invite.role)
    except HTTPException as error:
        if error.status_code != 409:
            print(f"Could not invite {args.email}: {error.detail}", file=sys.stderr)
            return 1
        listing = supabase_admin("GET", "/auth/v1/admin/users", params={"page": 1, "per_page": 1000}).json()
        match = next((u for u in listing.get("users", []) if str(u.get("email", "")).lower() == invite.email), None)
        if match is None:
            print(f"Could not find the existing account for {args.email}.", file=sys.stderr)
            return 1
        user = set_role(UUID(match["id"]), invite.role)
        print(f"{invite.email} already had an account; its role is now {invite.role}.")
        audit("role_changed", UUID(user["id"]), None)
        return 0
    print(f"Invitation sent to {invite.email} with role {invite.role}. They choose their password from the email link.")
    audit("created", UUID(user["id"]), None)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
