"""Add an optional expiry date to job postings."""

import sqlalchemy as sa
from alembic import op

revision = "0022_job_expiry"
down_revision = "0021_job_posting_details"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("content_entries", sa.Column("expires_on", sa.Date(), nullable=True))


def downgrade():
    op.drop_column("content_entries", "expires_on")
