"""Create private CRM customer, lead and activity storage."""

import sqlalchemy as sa
from alembic import op


revision = "0004_crm"
down_revision = "0003_resumes"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "crm_customers",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("email", sa.String(254), nullable=False),
        sa.Column("company", sa.String(160), nullable=True),
        sa.Column("telephone", sa.String(160), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_index(
        "ix_crm_customers_email",
        "crm_customers",
        ["email"],
    )

    op.create_table(
        "crm_leads",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "submission_id",
            sa.Uuid(),
            sa.ForeignKey("submissions.id", ondelete="RESTRICT"),
            nullable=True,
            unique=True,
        ),
        sa.Column(
            "customer_id",
            sa.Uuid(),
            sa.ForeignKey("crm_customers.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("priority", sa.String(16), nullable=False),
        sa.Column("assigned_to", sa.Uuid(), nullable=True),
        sa.Column(
            "next_follow_up_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('new', 'contacted', 'qualified', "
            "'proposal_sent', 'negotiation', 'won', 'lost')",
            name="ck_crm_leads_status",
        ),
        sa.CheckConstraint(
            "priority IN ('low', 'medium', 'high', 'urgent')",
            name="ck_crm_leads_priority",
        ),
    )

    op.create_index(
        "ix_crm_leads_customer_id",
        "crm_leads",
        ["customer_id"],
    )

    op.create_index(
        "ix_crm_leads_assigned_to",
        "crm_leads",
        ["assigned_to"],
    )

    op.create_index(
        "ix_crm_leads_status_created_at",
        "crm_leads",
        ["status", "created_at"],
    )

    op.create_index(
        "ix_crm_leads_next_follow_up_at",
        "crm_leads",
        ["next_follow_up_at"],
    )

    op.create_table(
        "crm_activities",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "lead_id",
            sa.Uuid(),
            sa.ForeignKey("crm_leads.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("actor_id", sa.Uuid(), nullable=True),
        sa.Column("activity_type", sa.String(40), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_index(
        "ix_crm_activities_lead_created_at",
        "crm_activities",
        ["lead_id", "created_at"],
    )

    if op.get_context().dialect.name == "postgresql":
        for table in (
            "crm_customers",
            "crm_leads",
            "crm_activities",
        ):
            op.execute(
                f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY"
            )


def downgrade():
    op.drop_index(
        "ix_crm_activities_lead_created_at",
        table_name="crm_activities",
    )
    op.drop_table("crm_activities")

    op.drop_index(
        "ix_crm_leads_next_follow_up_at",
        table_name="crm_leads",
    )
    op.drop_index(
        "ix_crm_leads_status_created_at",
        table_name="crm_leads",
    )
    op.drop_index(
        "ix_crm_leads_assigned_to",
        table_name="crm_leads",
    )
    op.drop_index(
        "ix_crm_leads_customer_id",
        table_name="crm_leads",
    )
    op.drop_table("crm_leads")

    op.drop_index(
        "ix_crm_customers_email",
        table_name="crm_customers",
    )
    op.drop_table("crm_customers")
