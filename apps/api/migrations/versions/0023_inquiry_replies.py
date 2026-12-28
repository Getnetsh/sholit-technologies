"""Store inbound email replies on inquiries."""

import sqlalchemy as sa
from alembic import op

revision = "0023_inquiry_replies"
down_revision = "0022_job_expiry"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "inquiry_replies",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "inquiry_id",
            sa.Uuid(),
            sa.ForeignKey("submissions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("resend_email_id", sa.String(64), nullable=False, unique=True),
        sa.Column("from_address", sa.String(254), nullable=False),
        sa.Column("subject", sa.String(500), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("received_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_inquiry_replies_inquiry_id", "inquiry_replies", ["inquiry_id"])
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE inquiry_replies ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_index("ix_inquiry_replies_inquiry_id", table_name="inquiry_replies")
    op.drop_table("inquiry_replies")
