"""Restricted Supabase project staff directory."""

from fastapi import HTTPException

from sqlalchemy import text


STAFF_FILTER = """
    raw_app_meta_data ->> 'sholit_role'
        IN ('super_admin', 'admin', 'support_manager', 'employee')
    AND email IS NOT NULL
    AND email_confirmed_at IS NOT NULL
    AND deleted_at IS NULL
    AND (
        banned_until IS NULL
        OR banned_until <= NOW()
    )
"""


def verify_directory_backend(session):

    if session.get_bind().dialect.name != "postgresql":

        raise HTTPException(
            503,
            "Staff directory temporarily unavailable.",
        )


def eligible_pm_staff(session, staff_id):

    verify_directory_backend(session)

    return bool(
        session.execute(
            text(
                "SELECT EXISTS ("
                "SELECT 1 FROM auth.users "
                f"WHERE {STAFF_FILTER} "
                "AND id = :staff_id)"
            ),
            {"staff_id": staff_id},
        ).scalar_one()
    )


def list_pm_staff(session, page, page_size):

    verify_directory_backend(session)

    total = session.execute(
        text(
            "SELECT COUNT(*) FROM auth.users "
            f"WHERE {STAFF_FILTER}"
        )
    ).scalar_one()

    items = session.execute(
        text(
            "SELECT id, email, "
            "raw_app_meta_data ->> 'sholit_role' AS role "
            "FROM auth.users "
            f"WHERE {STAFF_FILTER} "
            "ORDER BY email, id "
            "LIMIT :limit OFFSET :offset"
        ),
        {
            "limit": page_size,
            "offset": (page - 1) * page_size,
        },
    ).mappings().all()

    return total, items
