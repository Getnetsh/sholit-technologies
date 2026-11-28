"""Create enterprise project management tables."""

from alembic import op
import sqlalchemy as sa

revision = "0006_project_management"
down_revision = "0005_crm_privileges"
branch_labels = None
depends_on = None

TABLES = (
    "pm_projects",
    "pm_milestones",
    "pm_members",
    "pm_tasks",
    "pm_activities",
)


def timestamps():
    return [
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
        ),
    ]


def upgrade():

    op.create_table(
        "pm_projects",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "lead_id",
            sa.Uuid(),
            sa.ForeignKey("crm_leads.id", ondelete="RESTRICT"),
            nullable=True,
            unique=True,
        ),
        sa.Column(
            "customer_id",
            sa.Uuid(),
            sa.ForeignKey("crm_customers.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("priority", sa.String(16), nullable=False),
        sa.Column("created_by", sa.Uuid(), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("due_date", sa.Date(), nullable=True),
        *timestamps(),
        sa.CheckConstraint(
            "status IN ('planning', 'in_progress', "
            "'on_hold', 'under_review', "
            "'completed', 'cancelled')",
            name="ck_pm_project_status",
        ),
        sa.CheckConstraint(
            "priority IN ('low', 'medium', 'high', 'urgent')",
            name="ck_pm_project_priority",
        ),
        sa.CheckConstraint(
            "due_date IS NULL OR start_date IS NULL "
            "OR due_date >= start_date",
            name="ck_pm_project_dates",
        ),
    )

    op.create_index(
        "ix_pm_projects_customer_id",
        "pm_projects",
        ["customer_id"],
    )

    op.create_index(
        "ix_pm_projects_due_date",
        "pm_projects",
        ["due_date"],
    )

    op.create_index(
        "ix_pm_projects_status_created",
        "pm_projects",
        ["status", "created_at"],
    )

    op.create_table(
        "pm_milestones",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "project_id",
            sa.Uuid(),
            sa.ForeignKey("pm_projects.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        *timestamps(),
        sa.UniqueConstraint(
            "project_id",
            "id",
            name="uq_pm_milestone_project_id",
        ),
        sa.CheckConstraint(
            "status IN ('pending', 'in_progress', "
            "'completed', 'cancelled')",
            name="ck_pm_milestone_status",
        ),
    )

    op.create_index(
        "ix_pm_milestones_project_due",
        "pm_milestones",
        ["project_id", "due_date"],
    )

    op.create_table(
        "pm_members",
        sa.Column(
            "project_id",
            sa.Uuid(),
            sa.ForeignKey("pm_projects.id", ondelete="RESTRICT"),
            primary_key=True,
        ),
        sa.Column("staff_id", sa.Uuid(), primary_key=True),
        sa.Column("project_role", sa.String(24), nullable=False),
        sa.Column("added_by", sa.Uuid(), nullable=False),
        sa.Column(
            "joined_at",
            sa.DateTime(timezone=True),
            nullable=False,
        ),
        sa.CheckConstraint(
            "project_role IN ('manager', 'developer', "
            "'designer', 'tester', 'member', 'viewer')",
            name="ck_pm_member_role",
        ),
    )

    op.create_index(
        "ix_pm_members_staff",
        "pm_members",
        ["staff_id"],
    )

    op.create_table(
        "pm_tasks",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "project_id",
            sa.Uuid(),
            sa.ForeignKey("pm_projects.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("milestone_id", sa.Uuid(), nullable=True),
        sa.Column("assignee_id", sa.Uuid(), nullable=True),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("priority", sa.String(16), nullable=False),
        sa.Column("estimated_minutes", sa.Integer(), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("created_by", sa.Uuid(), nullable=False),
        *timestamps(),
        sa.ForeignKeyConstraint(
            ["project_id", "milestone_id"],
            ["pm_milestones.project_id", "pm_milestones.id"],
            name="fk_pm_task_project_milestone",
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["project_id", "assignee_id"],
            ["pm_members.project_id", "pm_members.staff_id"],
            name="fk_pm_task_project_member",
            ondelete="RESTRICT",
        ),
        sa.CheckConstraint(
            "status IN ('todo', 'in_progress', "
            "'in_review', 'done', 'blocked', 'cancelled')",
            name="ck_pm_task_status",
        ),
        sa.CheckConstraint(
            "priority IN ('low', 'medium', 'high', 'urgent')",
            name="ck_pm_task_priority",
        ),
        sa.CheckConstraint(
            "estimated_minutes IS NULL "
            "OR estimated_minutes >= 0",
            name="ck_pm_task_estimated_minutes",
        ),
        sa.CheckConstraint(
            "due_date IS NULL OR start_date IS NULL "
            "OR due_date >= start_date",
            name="ck_pm_task_dates",
        ),
    )

    op.create_index(
        "ix_pm_tasks_project_status",
        "pm_tasks",
        ["project_id", "status"],
    )

    op.create_index(
        "ix_pm_tasks_assignee",
        "pm_tasks",
        ["assignee_id"],
    )

    op.create_index(
        "ix_pm_tasks_due",
        "pm_tasks",
        ["due_date"],
    )

    op.create_table(
        "pm_activities",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "project_id",
            sa.Uuid(),
            sa.ForeignKey("pm_projects.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("actor_id", sa.Uuid(), nullable=True),
        sa.Column("activity_type", sa.String(40), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
        ),
    )

    op.create_index(
        "ix_pm_activities_project_created",
        "pm_activities",
        ["project_id", "created_at"],
    )

    connection = op.get_bind()

    if connection.dialect.name == "postgresql":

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
                    f'REVOKE ALL PRIVILEGES ON TABLE '
                    f'public."{table}" FROM "{role}"'
                )

                for privilege in (
                    "SELECT",
                    "INSERT",
                    "UPDATE",
                    "DELETE",
                    "TRUNCATE",
                    "REFERENCES",
                    "TRIGGER",
                ):

                    allowed = connection.execute(
                        sa.text(
                            "SELECT has_table_privilege("
                            ":role, :table, :privilege)"
                        ),
                        {
                            "role": role,
                            "table": f"public.{table}",
                            "privilege": privilege,
                        },
                    ).scalar_one()

                    if allowed:
                        raise RuntimeError(
                            "Unexpected effective privilege: "
                            f"{role} {table} {privilege}"
                        )

                for privilege in (
                    "SELECT",
                    "INSERT",
                    "UPDATE",
                    "REFERENCES",
                ):

                    allowed = connection.execute(
                        sa.text(
                            "SELECT has_any_column_privilege("
                            ":role, :table, :privilege)"
                        ),
                        {
                            "role": role,
                            "table": f"public.{table}",
                            "privilege": privilege,
                        },
                    ).scalar_one()

                    if allowed:
                        raise RuntimeError(
                            "Unexpected column privilege: "
                            f"{role} {table} {privilege}"
                        )


def downgrade():

    for table in reversed(TABLES):
        op.drop_table(table)
