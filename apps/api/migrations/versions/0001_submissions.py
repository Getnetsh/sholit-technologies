"""Create private inquiry storage."""

from alembic import op
import sqlalchemy as sa

revision = "0001_submissions"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "submissions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("kind", sa.String(24), nullable=False),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_submissions_kind", "submissions", ["kind"])
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE submissions ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_index("ix_submissions_kind", table_name="submissions")
    op.drop_table("submissions")
