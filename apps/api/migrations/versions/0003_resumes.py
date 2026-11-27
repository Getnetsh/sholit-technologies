"""Store PDF resumes privately."""

import sqlalchemy as sa
from alembic import op

revision = "0003_resumes"
down_revision = "0002_content"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "application_resumes",
        sa.Column("submission_id", sa.Uuid(), sa.ForeignKey("submissions.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("file_data", sa.LargeBinary(), nullable=False),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE application_resumes ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_table("application_resumes")
