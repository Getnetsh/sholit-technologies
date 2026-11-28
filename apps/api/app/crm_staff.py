from uuid import UUID

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.crm_schemas import StaffResponse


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


def verify_directory_backend(session: Session) -> None:
    if session.get_bind().dialect.name != "postgresql":
        raise SQLAlchemyError(
            "Staff directory requires PostgreSQL."
        )


def list_eligible_staff(
    session: Session,
    page: int,
    page_size: int,
) -> tuple[list[StaffResponse], int]:
    verify_directory_backend(session)

    total = session.execute(
        text(
            "SELECT COUNT(*) FROM auth.users WHERE "
            + ELIGIBLE_STAFF_FILTER
        )
    ).scalar_one()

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
            LIMIT :limit OFFSET :offset
            """
        ),
        {
            "limit": page_size,
            "offset": (page - 1) * page_size,
        },
    ).mappings().all()

    return [
        StaffResponse.model_validate(dict(record))
        for record in records
    ], total


def eligible_staff_member(
    session: Session,
    user_id: UUID,
) -> StaffResponse | None:
    verify_directory_backend(session)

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
