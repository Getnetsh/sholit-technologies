"""Create protected enterprise audit event storage."""

from alembic import op
import sqlalchemy as sa


revision = "0007_audit_logs"
down_revision = "0006_merge_content_pm"
branch_labels = None
depends_on = None


def upgrade():

    op.create_table(
        "audit_events",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("actor_id", sa.Uuid(), nullable=True),
        sa.Column("actor_role", sa.String(32), nullable=False),
        sa.Column("category", sa.String(32), nullable=False),
        sa.Column("action", sa.String(40), nullable=False),
        sa.Column("entity_type", sa.String(40), nullable=False),
        sa.Column("entity_id", sa.Uuid(), nullable=True),
        sa.Column("outcome", sa.String(16), nullable=False),
        sa.Column("request_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
        ),
        sa.CheckConstraint(
            "category IN ('authentication', 'administration', "
            "'crm', 'projects', 'ai', 'content', 'careers', "
            "'security')",
            name="ck_audit_category",
        ),
        sa.CheckConstraint(
            "outcome IN ('success', 'failure', 'denied')",
            name="ck_audit_outcome",
        ),
        sa.CheckConstraint(
            "actor_role IN ('super_admin', 'admin', "
            "'support_manager', 'content_editor', 'hr_manager', "
            "'employee', 'customer', 'anonymous', 'system', "
            "'unknown')",
            name="ck_audit_actor_role",
        ),
        sa.CheckConstraint(
            "action IN ('created', 'updated', 'deleted', "
            "'assigned', 'unassigned', 'status_changed', "
            "'role_changed', 'converted', 'published', "
            "'unpublished', 'login', 'logout', 'password_reset', "
            "'access_requested', 'analysis_requested', "
            "'analysis_completed', 'exported', 'viewed')",
            name="ck_audit_action",
        ),
        sa.CheckConstraint(
            "entity_type IN ('account', 'session', 'lead', "
            "'customer', 'lead_activity', 'project', 'task', "
            "'milestone', 'project_member', 'content_entry', "
            "'job_application', 'resume', 'submission', "
            "'ai_analysis', 'business_insights', "
            "'audit_events', 'system')",
            name="ck_audit_entity_type",
        ),
        sa.CheckConstraint(
            "(actor_role IN ('anonymous', 'system', 'unknown') "
            "AND actor_id IS NULL) OR "
            "(actor_role NOT IN ('anonymous', 'system', 'unknown') "
            "AND actor_id IS NOT NULL)",
            name="ck_audit_actor_identity",
        ),
    )

    indexes = (
        ("ix_audit_events_created", ["created_at", "id"]),
        (
            "ix_audit_events_actor_created",
            ["actor_id", "created_at"],
        ),
        (
            "ix_audit_events_category_created",
            ["category", "created_at"],
        ),
        (
            "ix_audit_events_entity",
            ["entity_type", "entity_id"],
        ),
        (
            "ix_audit_events_outcome_created",
            ["outcome", "created_at"],
        ),
        ("ix_audit_events_request", ["request_id"]),
    )

    for name, columns in indexes:
        op.create_index(name, "audit_events", columns)

    connection = op.get_bind()

    if connection.dialect.name == "postgresql":

        op.execute(
            "ALTER TABLE public.audit_events "
            "ENABLE ROW LEVEL SECURITY"
        )

        op.execute(
            "REVOKE ALL PRIVILEGES ON TABLE "
            "public.audit_events FROM PUBLIC"
        )

        for role in (
            "anon",
            "authenticated",
            "service_role",
        ):

            exists = connection.execute(
                sa.text(
                    "SELECT EXISTS ("
                    "SELECT 1 FROM pg_roles "
                    "WHERE rolname = :role)"
                ),
                {"role": role},
            ).scalar_one()

            if not exists:
                continue

            op.execute(
                "REVOKE ALL PRIVILEGES ON TABLE "
                f'public.audit_events FROM "{role}"'
            )

            for privilege in (
                "SELECT", "INSERT", "UPDATE",
                "DELETE", "TRUNCATE",
                "REFERENCES", "TRIGGER",
            ):

                allowed = connection.execute(
                    sa.text(
                        "SELECT has_table_privilege("
                        ":role, 'public.audit_events', :privilege)"
                    ),
                    {"role": role, "privilege": privilege},
                ).scalar_one()

                if allowed:
                    raise RuntimeError(
                        f"Unexpected audit privilege: "
                        f"{role} {privilege}"
                    )

            for privilege in (
                "SELECT", "INSERT", "UPDATE", "REFERENCES",
            ):

                allowed = connection.execute(
                    sa.text(
                        "SELECT has_any_column_privilege("
                        ":role, 'public.audit_events', :privilege)"
                    ),
                    {"role": role, "privilege": privilege},
                ).scalar_one()

                if allowed:
                    raise RuntimeError(
                        f"Unexpected audit column privilege: "
                        f"{role} {privilege}"
                    )

        op.execute(
            """
            CREATE FUNCTION public.reject_audit_event_mutation()
            RETURNS trigger
            LANGUAGE plpgsql
            SET search_path = pg_catalog
            AS $$
            BEGIN
                RAISE EXCEPTION 'Audit events are append-only'
                    USING ERRCODE = '42501';
                RETURN NULL;
            END;
            $$;
            """
        )

        op.execute(
            "REVOKE ALL ON FUNCTION "
            "public.reject_audit_event_mutation() FROM PUBLIC"
        )

        op.execute(
            """
            CREATE TRIGGER protect_audit_events
            BEFORE UPDATE OR DELETE OR TRUNCATE
            ON public.audit_events
            FOR EACH STATEMENT
            EXECUTE FUNCTION public.reject_audit_event_mutation()
            """
        )

    elif connection.dialect.name == "sqlite":

        for operation in ("UPDATE", "DELETE"):

            op.execute(
                f"""
                CREATE TRIGGER protect_audit_{operation.lower()}
                BEFORE {operation} ON audit_events
                BEGIN
                    SELECT RAISE(ABORT, 'Audit events are append-only');
                END
                """
            )


def downgrade():

    connection = op.get_bind()

    if connection.dialect.name == "postgresql":

        raise RuntimeError(
            "Audit history must not be deleted by a live downgrade."
        )

    count = connection.execute(
        sa.text("SELECT COUNT(*) FROM audit_events")
    ).scalar_one()

    if count:
        raise RuntimeError(
            "Cannot downgrade a populated audit table."
        )

    op.drop_table("audit_events")
