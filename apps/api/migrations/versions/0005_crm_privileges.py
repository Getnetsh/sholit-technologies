"""Restrict direct access to private CRM tables."""

from alembic import op

revision = "0005_crm_privileges"
down_revision = "0004_crm"
branch_labels = None
depends_on = None

TABLES = (
    "crm_customers",
    "crm_leads",
    "crm_activities",
)


def upgrade():
    connection = op.get_bind()

    if connection.dialect.name != "postgresql":
        return

    for table in TABLES:
        op.execute(
            f'ALTER TABLE public."{table}" '
            "ENABLE ROW LEVEL SECURITY"
        )

        op.execute(
            f'REVOKE ALL PRIVILEGES ON TABLE '
            f'public."{table}" FROM PUBLIC'
        )

    for role in ("anon", "authenticated"):
        exists = connection.exec_driver_sql(
            "SELECT EXISTS ("
            "SELECT 1 FROM pg_roles "
            f"WHERE rolname = '{role}'"
            ")"
        ).scalar()

        if exists:
            for table in TABLES:
                op.execute(
                    f'REVOKE ALL PRIVILEGES ON TABLE '
                    f'public."{table}" FROM "{role}"'
                )

            for table in TABLES:
                for privilege in (
                    "SELECT",
                    "INSERT",
                    "UPDATE",
                    "DELETE",
                    "TRUNCATE",
                    "REFERENCES",
                    "TRIGGER",
                ):
                    granted = connection.exec_driver_sql(
                        "SELECT has_table_privilege("
                        f"'{role}', "
                        f"'public.{table}', "
                        f"'{privilege}')"
                    ).scalar()

                    if granted:
                        raise RuntimeError(
                            f"Unexpected effective privilege: "
                            f"{role} {table} {privilege}"
                        )


def downgrade():
    if op.get_bind().dialect.name == "postgresql":
        raise RuntimeError(
            "Restore previous grants only through "
            "a reviewed deployment-specific migration."
        )
