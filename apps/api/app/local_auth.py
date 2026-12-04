"""Built-in email and password sign-in for staff, stored in Sholit's own database.

This works without any external identity provider. Passwords are hashed with scrypt;
sessions are random opaque tokens (prefixed ``sl_``) whose SHA-256 digest is stored, so a
database leak does not reveal usable sessions. Repeated failures lock an account briefly.

Administrators create password accounts and set a temporary password; the staff member
then changes it from their account page. The first super administrator is created from
the server with ``python -m app.local_auth create <email> super_admin``, which prompts for
the password so it never appears in shell history or logs.
"""

import argparse
import base64
import getpass
import hashlib
import hmac
import secrets
import sys
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Uuid, delete, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import inquiries
from app.admin import bearer
from app.audit_service import record_event

TOKEN_PREFIX = "sl_"
SESSION_LIFETIME = timedelta(hours=8)
MAX_FAILURES = 5
LOCKOUT = timedelta(minutes=15)
MIN_PASSWORD = 12
MAX_PASSWORD = 1024
SCRYPT = {"n": 2**14, "r": 8, "p": 1}

StaffRole = Literal["super_admin", "admin", "support_manager", "content_editor", "hr_manager", "employee"]
STAFF_ROLES: tuple[str, ...] = StaffRole.__args__  # type: ignore[attr-defined]
PRIVILEGED_ROLES = frozenset({"super_admin", "admin"})

router = APIRouter(prefix="/api/v1/auth", tags=["staff sign-in"])
admin_router = APIRouter(prefix="/api/v1/admin/staff-logins", tags=["staff accounts"])


class StaffLogin(inquiries.Base):
    __tablename__ = "staff_logins"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(254), unique=True, nullable=False)
    full_name: Mapped[str | None] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    failed_attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    must_change_password: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_sign_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class StaffLoginSession(inquiries.Base):
    __tablename__ = "staff_login_sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    account_id: Mapped[UUID] = mapped_column(Uuid, ForeignKey("staff_logins.id", ondelete="CASCADE"), index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


def now() -> datetime:
    return datetime.now(timezone.utc)


def aware(value: datetime | None) -> datetime | None:
    # SQLite returns naive datetimes; treat them as UTC.
    return value.replace(tzinfo=timezone.utc) if value is not None and value.tzinfo is None else value


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, dklen=32, **SCRYPT)
    encode = lambda raw: base64.b64encode(raw).decode()  # noqa: E731
    return f"scrypt${SCRYPT['n']}${SCRYPT['r']}${SCRYPT['p']}${encode(salt)}${encode(digest)}"


def check_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt, digest = stored.split("$")
        if scheme != "scrypt":
            return False
        expected = base64.b64decode(digest)
        actual = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), dklen=len(expected), n=int(n), r=int(r), p=int(p))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, expected)


# Checked against unknown emails so a missing account takes as long as a wrong password.
DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def normalize_email(value: str) -> str:
    email = value.strip().lower()
    if len(email) > 254 or "@" not in email or any(character.isspace() for character in email):
        raise ValueError("Enter a valid email address.")
    local, _, domain = email.rpartition("@")
    if not local or "." not in domain or domain.startswith(".") or domain.endswith("."):
        raise ValueError("Enter a valid email address.")
    return email


TEMPORARY_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def temporary_password() -> str:
    """A strong one-time password, grouped for reading aloud or typing (e.g. abcd-EFGH-2345-wxyz)."""
    return "-".join("".join(secrets.choice(TEMPORARY_ALPHABET) for _ in range(4)) for _ in range(4))


def validate_password(value: str) -> str:
    if not MIN_PASSWORD <= len(value) <= MAX_PASSWORD:
        raise ValueError(f"Use a password of at least {MIN_PASSWORD} characters.")
    return value


def local_user(token: str) -> dict:
    """Resolve a built-in session token to the same user shape the rest of the API expects."""
    expired = HTTPException(401, "Your session expired.", headers={"WWW-Authenticate": "Bearer"})
    try:
        with Session(inquiries.engine) as session:
            record = session.get(StaffLoginSession, token_digest(token))
            if record is None:
                raise expired
            if aware(record.expires_at) <= now():
                session.delete(record)
                session.commit()
                raise expired
            account = session.get(StaffLogin, record.account_id)
            if account is None or not account.active or account.role not in STAFF_ROLES:
                raise expired
            return {
                "id": str(account.id),
                "email": account.email,
                "app_metadata": {"sholit_role": account.role, "sign_in_method": "password"},
                "user_metadata": {"full_name": account.full_name},
                "must_change_password": account.must_change_password,
            }
    except SQLAlchemyError:
        raise HTTPException(503, "Administration sign-in is unavailable.") from None


def audit(action: str, account_id: UUID, actor: dict | None, outcome: str = "success", category: str = "administration") -> None:
    principal = SimpleNamespace(role=actor["role"], user_id=UUID(actor["id"])) if actor else None
    try:
        with Session(inquiries.engine) as session:
            record_event(session, category=category, action=action, entity_type="account",
                         entity_id=account_id, principal=principal, outcome=outcome)
            session.commit()
    except Exception:  # Auditing never blocks sign-in or account changes.
        pass


def start_session(session: Session, account: StaffLogin) -> tuple[str, int]:
    token = TOKEN_PREFIX + secrets.token_urlsafe(32)
    issued = now()
    session.execute(delete(StaffLoginSession).where(StaffLoginSession.expires_at <= issued))
    session.add(StaffLoginSession(token_hash=token_digest(token), account_id=account.id, created_at=issued, expires_at=issued + SESSION_LIFETIME))
    return token, int(SESSION_LIFETIME.total_seconds())


# ---- Sign-in endpoints ------------------------------------------------------------


class LoginRequest(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=MAX_PASSWORD)


class LoginResult(BaseModel):
    access_token: str
    expires_in: int
    role: StaffRole
    must_change_password: bool


class CurrentUser(BaseModel):
    id: UUID
    email: str | None
    name: str | None
    role: StaffRole
    sign_in_method: Literal["password", "supabase"]
    must_change_password: bool = False


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=MAX_PASSWORD)
    new_password: str

    @field_validator("new_password")
    @classmethod
    def strong(cls, value: str) -> str:
        return validate_password(value)


@router.post("/login", response_model=LoginResult)
def login(request: LoginRequest, response: Response) -> LoginResult:
    response.headers["Cache-Control"] = "no-store"
    failed = HTTPException(401, "Sign-in failed. Check your work email and current password. For security, we can't identify which credential was incorrect. Use your account's password recovery option if needed.")
    try:
        email = normalize_email(request.email)
    except ValueError:
        check_password(request.password, DUMMY_HASH)
        raise failed from None
    try:
        with Session(inquiries.engine) as session:
            account = session.scalar(select(StaffLogin).where(StaffLogin.email == email))
            if account is None:
                check_password(request.password, DUMMY_HASH)
                raise failed
            if aware(account.locked_until) and aware(account.locked_until) > now():
                audit("login", account.id, None, "denied", "authentication")
                raise HTTPException(429, "Too many failed attempts. Try again in a few minutes.")
            if not check_password(request.password, account.password_hash) or not account.active:
                account.failed_attempts += 1
                if account.failed_attempts >= MAX_FAILURES:
                    account.failed_attempts = 0
                    account.locked_until = now() + LOCKOUT
                session.commit()
                audit("login", account.id, None, "failure", "authentication")
                raise failed
            account.failed_attempts = 0
            account.locked_until = None
            account.last_sign_in_at = now()
            token, lifetime = start_session(session, account)
            result = LoginResult(access_token=token, expires_in=lifetime, role=account.role, must_change_password=account.must_change_password)
            account_id = account.id
            session.commit()
    except SQLAlchemyError:
        raise HTTPException(503, "Administration sign-in is unavailable.") from None
    audit("login", account_id, {"id": str(account_id), "role": result.role}, category="authentication")
    return result


def bearer_token(credentials: HTTPAuthorizationCredentials | None) -> str:
    if credentials is None:
        raise HTTPException(401, "Sign-in required.", headers={"WWW-Authenticate": "Bearer"})
    return credentials.credentials


def current_user(credentials, allow_temporary: bool = False) -> dict:
    from app.admin import verified_user  # Imported here: app.admin resolves built-in tokens through this module.
    return verified_user(credentials, allow_temporary=allow_temporary)


@router.get("/me", response_model=CurrentUser)
def me(response: Response, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> CurrentUser:
    response.headers["Cache-Control"] = "no-store"
    user = current_user(credentials, allow_temporary=True)
    metadata = user.get("app_metadata") if isinstance(user.get("app_metadata"), dict) else {}
    role = metadata.get("sholit_role")
    if role not in STAFF_ROLES:
        raise HTTPException(403, "This account has no staff access.")
    names = user.get("user_metadata") if isinstance(user.get("user_metadata"), dict) else {}
    return CurrentUser(
        id=UUID(str(user["id"])), email=user.get("email"), name=names.get("full_name"), role=role,
        sign_in_method="password" if metadata.get("sign_in_method") == "password" else "supabase",
        must_change_password=bool(user.get("must_change_password")),
    )


@router.post("/logout", status_code=204)
def logout(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> Response:
    token = bearer_token(credentials)
    if token.startswith(TOKEN_PREFIX):
        try:
            with Session(inquiries.engine) as session:
                session.execute(delete(StaffLoginSession).where(StaffLoginSession.token_hash == token_digest(token)))
                session.commit()
        except SQLAlchemyError:
            raise HTTPException(503, "Administration sign-in is unavailable.") from None
    return Response(status_code=204)


@router.post("/password", status_code=204)
def change_password(change: PasswordChange, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> Response:
    token = bearer_token(credentials)
    if not token.startswith(TOKEN_PREFIX):
        raise HTTPException(400, "This account's password is managed by the sign-in provider.")
    user = local_user(token)
    try:
        with Session(inquiries.engine) as session:
            account = session.get(StaffLogin, UUID(user["id"]))
            if account is None or not check_password(change.current_password, account.password_hash):
                raise HTTPException(403, "Your current password is incorrect.")
            account.password_hash = hash_password(change.new_password)
            account.must_change_password = False
            # Sign out every other session for this account.
            session.execute(delete(StaffLoginSession).where(
                StaffLoginSession.account_id == account.id, StaffLoginSession.token_hash != token_digest(token)))
            session.commit()
    except SQLAlchemyError:
        raise HTTPException(503, "Administration sign-in is unavailable.") from None
    audit("password_reset", UUID(user["id"]), {"id": user["id"], "role": user["app_metadata"]["sholit_role"]})
    return Response(status_code=204)


# ---- Administration of password accounts ----------------------------------------


class PasswordAccount(BaseModel):
    id: UUID
    email: str
    name: str | None
    role: StaffRole
    active: bool
    must_change_password: bool
    last_sign_in_at: datetime | None
    created_at: datetime
    is_self: bool
    failed_attempts: int = 0
    locked_until: datetime | None = None
    active_sessions: int = 0


class CreatedPasswordAccount(PasswordAccount):
    # Only set when the server generated the password; shown to the administrator once.
    temporary_password: str | None = None
    # Whether the account emails (welcome + temporary password) were handed to the mail service.
    emailed: bool = False


class PasswordAccountPage(BaseModel):
    items: list[PasswordAccount]
    viewer_role: StaffRole
    assignable_roles: list[StaffRole]


class PasswordAccountCreate(BaseModel):
    email: str
    name: str | None = Field(default=None, max_length=120)
    role: StaffRole
    password: str | None = None  # Left empty, the server generates a temporary password.

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str) -> str:
        return normalize_email(value)

    @field_validator("password")
    @classmethod
    def strong(cls, value: str | None) -> str | None:
        return None if not value else validate_password(value)


class PasswordAccountChange(BaseModel):
    role: StaffRole | None = None
    active: bool | None = None
    password: str | None = None
    generate_password: bool = False
    email: str | None = None
    name: str | None = Field(default=None, max_length=120)
    unlock: bool = False

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str | None) -> str | None:
        return None if value is None else normalize_email(value)

    @field_validator("password")
    @classmethod
    def strong(cls, value: str | None) -> str | None:
        return None if value is None else validate_password(value)


def assignable_roles(viewer_role: str) -> list[str]:
    if viewer_role == "super_admin":
        return list(STAFF_ROLES)
    if viewer_role == "admin":
        return [role for role in STAFF_ROLES if role not in PRIVILEGED_ROLES]
    return []


def account_manager(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> dict:
    user = current_user(credentials)
    metadata = user.get("app_metadata")
    role = metadata.get("sholit_role") if isinstance(metadata, dict) else None
    if role not in PRIVILEGED_ROLES:
        raise HTTPException(403, "Only administrators can manage staff accounts.")
    return {"id": str(user["id"]), "role": role}


def view(account: StaffLogin, viewer_id: str, active_sessions: int = 0) -> PasswordAccount:
    locked = aware(account.locked_until)
    return PasswordAccount(
        id=account.id, email=account.email, name=account.full_name, role=account.role, active=account.active,
        must_change_password=account.must_change_password, last_sign_in_at=aware(account.last_sign_in_at),
        created_at=aware(account.created_at), is_self=str(account.id) == viewer_id,
        failed_attempts=account.failed_attempts, locked_until=locked if locked and locked > now() else None,
        active_sessions=active_sessions,
    )


def session_counts(session: Session) -> dict[UUID, int]:
    rows = session.execute(
        select(StaffLoginSession.account_id, func.count()).where(StaffLoginSession.expires_at > now())
        .group_by(StaffLoginSession.account_id)
    ).all()
    return {account_id: count for account_id, count in rows}


@admin_router.get("", response_model=PasswordAccountPage)
def list_accounts(response: Response, viewer: Annotated[dict, Depends(account_manager)]) -> PasswordAccountPage:
    response.headers["Cache-Control"] = "no-store"
    order = {role: index for index, role in enumerate(STAFF_ROLES)}
    try:
        with Session(inquiries.engine) as session:
            counts = session_counts(session)
            accounts = [view(account, viewer["id"], counts.get(account.id, 0)) for account in session.scalars(select(StaffLogin))]
    except SQLAlchemyError:
        raise HTTPException(503, "Staff accounts are unavailable.") from None
    accounts.sort(key=lambda account: (not account.active, order[account.role], account.email))
    return PasswordAccountPage(items=accounts, viewer_role=viewer["role"], assignable_roles=assignable_roles(viewer["role"]))


@admin_router.post("", response_model=CreatedPasswordAccount, status_code=201)
def create_account(request: PasswordAccountCreate, viewer: Annotated[dict, Depends(account_manager)]) -> CreatedPasswordAccount:
    if request.role not in assignable_roles(viewer["role"]):
        raise HTTPException(403, "Only a super administrator can grant administrator access.")
    generated = None if request.password else temporary_password()
    try:
        with Session(inquiries.engine) as session:
            if session.scalar(select(StaffLogin.id).where(StaffLogin.email == request.email)):
                raise HTTPException(409, "An account with this email already exists.")
            account = StaffLogin(email=request.email, full_name=(request.name or "").strip() or None, role=request.role,
                                 password_hash=hash_password(request.password or generated), must_change_password=True, created_at=now())
            session.add(account)
            session.commit()
            result = CreatedPasswordAccount(**view(account, viewer["id"]).model_dump(), temporary_password=generated)
    except SQLAlchemyError:
        raise HTTPException(503, "Staff accounts are unavailable.") from None
    audit("created", result.id, viewer)
    welcomed = send_account_email(result, "account_invite")
    # The password goes in its own email, only after the welcome email with the user ID and sign-in link.
    result.emailed = welcomed and send_account_email(result, "temporary_password", password=request.password or generated)
    return result


def send_account_email(account: PasswordAccount, template: str, **context) -> bool:
    from app import email_service, email_templates  # Imported here to keep sign-in independent of email.
    return email_service.send_quietly(account.email, email_templates.render(template, {
        "name": account.name or "", "role": account.role, "email": account.email,
        "url": f"{email_templates.SITE}/admin", **context}))


@admin_router.patch("/{account_id}", response_model=CreatedPasswordAccount)
def change_account(account_id: UUID, change: PasswordAccountChange, viewer: Annotated[dict, Depends(account_manager)]) -> CreatedPasswordAccount:
    if str(account_id) == viewer["id"] and (change.role is not None or change.active is not None):
        raise HTTPException(403, "You cannot change your own role or deactivate yourself.")
    if change.generate_password and str(account_id) == viewer["id"]:
        raise HTTPException(403, "Change your own password from My account.")
    generated = temporary_password() if change.generate_password and change.password is None else None
    if generated:
        change = change.model_copy(update={"password": generated})
    previous_email = None
    try:
        with Session(inquiries.engine) as session:
            account = session.get(StaffLogin, account_id)
            if account is None:
                raise HTTPException(404, "Staff account not found.")
            if str(account_id) != viewer["id"] and account.role in PRIVILEGED_ROLES and viewer["role"] != "super_admin":
                raise HTTPException(403, "Only a super administrator can change administrator accounts.")
            if change.role is not None:
                if change.role not in assignable_roles(viewer["role"]):
                    raise HTTPException(403, "Only a super administrator can grant administrator access.")
                account.role = change.role
            if change.active is not None:
                account.active = change.active
            if change.email is not None and change.email != account.email:
                if session.scalar(select(StaffLogin.id).where(StaffLogin.email == change.email, StaffLogin.id != account.id)):
                    raise HTTPException(409, "Another account already uses this email.")
                previous_email, account.email = account.email, change.email
            if change.name is not None:
                account.full_name = change.name.strip() or None
            if change.unlock:
                account.failed_attempts = 0
                account.locked_until = None
            if change.password is not None:
                account.password_hash = hash_password(change.password)
                account.must_change_password = str(account_id) != viewer["id"]
                account.failed_attempts = 0
                account.locked_until = None
            # Require reauthentication after sensitive account changes.
            if (
                change.password is not None
                or change.active is False
                or change.role is not None
                or previous_email is not None
            ):
                session.execute(delete(StaffLoginSession).where(StaffLoginSession.account_id == account.id))
            session.commit()
            result = CreatedPasswordAccount(**view(account, viewer["id"], session_counts(session).get(account.id, 0)).model_dump(),
                                            temporary_password=generated)
    except SQLAlchemyError:
        raise HTTPException(503, "Staff accounts are unavailable.") from None
    action = ("password_reset" if change.password else "role_changed" if change.role else
              "status_changed" if change.active is not None or change.unlock else "updated")
    audit(action, account_id, viewer)
    if change.password is not None and str(account_id) != viewer["id"]:
        result.emailed = send_account_email(result, "temporary_password", password=change.password, reset=True)
    if previous_email:
        from app import email_service, email_templates
        email_service.send_quietly(previous_email, email_templates.render("email_changed", {
            "name": result.name or "", "new_email": result.email}))
    return result


# ---- Server command line -----------------------------------------------------------


def prompt_password() -> str:
    first = getpass.getpass("New password (at least 12 characters): ")
    if getpass.getpass("Repeat the password: ") != first:
        raise ValueError("The passwords did not match.")
    return validate_password(first)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Manage Sholit password sign-in accounts from the server.")
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("create", help="Create a password account (prompts for the password).")
    create.add_argument("email")
    create.add_argument("role", choices=STAFF_ROLES)
    create.add_argument("--name", default=None)
    reset = commands.add_parser("reset-password", help="Set a new password and unlock the account.")
    reset.add_argument("email")
    args = parser.parse_args(argv)

    inquiries.initialize_local_database()
    try:
        email = normalize_email(args.email)
        password = prompt_password()
        with Session(inquiries.engine) as session:
            account = session.scalar(select(StaffLogin).where(StaffLogin.email == email))
            if args.command == "create":
                if account is not None:
                    print(f"{email} already has a password account. Use reset-password instead.", file=sys.stderr)
                    return 1
                account = StaffLogin(email=email, full_name=args.name, role=args.role, password_hash=hash_password(password),
                                     must_change_password=False, created_at=now())
                session.add(account)
                message = f"Created {args.role} password account for {email}."
                action = "created"
            else:
                if account is None:
                    print(f"No password account exists for {email}.", file=sys.stderr)
                    return 1
                account.password_hash = hash_password(password)
                account.failed_attempts = 0
                account.locked_until = None
                account.active = True
                session.execute(delete(StaffLoginSession).where(StaffLoginSession.account_id == account.id))
                message = f"Password reset for {email}; existing sessions were signed out."
                action = "password_reset"
            session.commit()
            account_id = account.id
    except ValueError as error:
        print(str(error), file=sys.stderr)
        return 1
    audit(action, account_id, None)
    print(message)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
