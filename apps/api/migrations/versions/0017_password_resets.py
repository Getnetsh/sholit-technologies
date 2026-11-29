"""Single-use password reset links for staff password accounts."""

import sqlalchemy as sa
from alembic import op

revision = "0017_password_resets"
down_revision = "0016_project_cards"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "staff_password_resets",
        sa.Column("token_hash", sa.String(length=64), primary_key=True),
        sa.Column("account_id", sa.Uuid(), sa.ForeignKey("staff_logins.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_staff_password_resets_account_id", "staff_password_resets", ["account_id"])
    if op.get_bind().dialect.name == "postgresql":
        op.execute("ALTER TABLE staff_password_resets ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_index("ix_staff_password_resets_account_id", table_name="staff_password_resets")
    op.drop_table("staff_password_resets")
