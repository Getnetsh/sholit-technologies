"""Editable site text blocks."""

import sqlalchemy as sa
from alembic import op

revision = "0011_site_blocks"
down_revision = "0010_merge_products_audit"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "site_blocks",
        sa.Column("key", sa.String(length=120), primary_key=True),
        sa.Column("text_en", sa.Text(), nullable=True),
        sa.Column("text_am", sa.Text(), nullable=True),
        sa.Column("hidden", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    if op.get_bind().dialect.name == "postgresql":
        op.execute("ALTER TABLE site_blocks ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("site_blocks")
