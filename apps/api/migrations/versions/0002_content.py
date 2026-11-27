"""Add editable public content."""

import sqlalchemy as sa
from alembic import op

revision = "0002_content"
down_revision = "0001_submissions"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "content_entries",
        sa.Column("kind", sa.String(20), primary_key=True),
        sa.Column("slug", sa.String(100), primary_key=True),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("summary", sa.String(500), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("published", sa.Boolean(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE content_entries ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_table("content_entries")
