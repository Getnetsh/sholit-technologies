"""Add unique human-readable reference_code column on submissions."""

import sqlalchemy as sa
from alembic import op

revision = "0025_application_reference_code"
down_revision = "0024_careers_matching_and_ai_endpoints"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "submissions",
        sa.Column("reference_code", sa.String(32), nullable=True),
    )
    op.create_index(
        "ix_submissions_reference_code",
        "submissions",
        ["reference_code"],
        unique=True,
    )


def downgrade():
    op.drop_index("ix_submissions_reference_code", table_name="submissions")
    op.drop_column("submissions", "reference_code")
