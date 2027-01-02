from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.crm_schemas import StaffResponse
from app.local_auth import StaffLogin

ELIGIBLE_CRM_ROLES = (
    "super_admin",
    "admin",
    "support_manager",
)

ELIGIBLE_STAFF_FILTER = """
    raw_app_meta_data ->> 'sholit_role' IN (
        'super_admin',
        'admin',
        'support_manager'
    )
    AND email IS NOT NULL
    AND email_confirmed_at IS NOT NULL
    AND deleted_at IS NULL
    AND (
        banned_until IS NULL
        OR banned_until <= NOW()
    )
"""


def _has_supabase_auth_users(session: Session) -> bool:
    if session.get_bind().dialect.name != "postgresql":
        return False
    return session.execute(
        text("SELECT to_regclass('auth.users')")
    ).scalar() is not None


def _local_eligible_staff(session: Session) -> list[StaffResponse]:
    rows = session.scalars(
        select(StaffLogin)
        .where(
            StaffLogin.active.is_(True),
            StaffLogin.role.in_(ELIGIBLE_CRM_ROLES),
        )
        .order_by(StaffLogin.email, StaffLogin.id)
    ).all()
    return [
        StaffResponse(
            id=row.id,
            email=row.email,
            role=row.role,
        )
        for row in rows
    ]


def list_eligible_staff(
    session: Session,
    page: int,
    page_size: int,
) -> tuple[list[StaffResponse], int]:
    members: dict[UUID, StaffResponse] = {
        member.id: member
        for member in _local_eligible_staff(session)
    }

    if _has_supabase_auth_users(session):
        records = session.execute(
            text(
                """
                SELECT
                    id,
                    email,
                    raw_app_meta_data ->> 'sholit_role' AS role
                FROM auth.users
                WHERE
                """
                + ELIGIBLE_STAFF_FILTER
                + """
                ORDER BY email, id
                """
            )
        ).mappings().all()

        for record in records:
            member = StaffResponse.model_validate(dict(record))
            members.setdefault(member.id, member)

    ordered = sorted(
        members.values(),
        key=lambda item: (item.email.lower(), str(item.id)),
    )
    total = len(ordered)
    offset = (page - 1) * page_size
    return ordered[offset:offset + page_size], total


def eligible_staff_member(
    session: Session,
    user_id: UUID,
) -> StaffResponse | None:
    local = session.scalar(
        select(StaffLogin).where(
            StaffLogin.id == user_id,
            StaffLogin.active.is_(True),
            StaffLogin.role.in_(ELIGIBLE_CRM_ROLES),
        )
    )
    if local is not None:
        return StaffResponse(
            id=local.id,
            email=local.email,
            role=local.role,
        )

    if not _has_supabase_auth_users(session):
        return None

    record = session.execute(
        text(
            """
            SELECT
                id,
                email,
                raw_app_meta_data ->> 'sholit_role' AS role
            FROM auth.users
            WHERE id = :user_id AND
            """
            + ELIGIBLE_STAFF_FILTER
        ),
        {"user_id": user_id},
    ).mappings().one_or_none()

    if record is None:
        return None

    return StaffResponse.model_validate(dict(record))
