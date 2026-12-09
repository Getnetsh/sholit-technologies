"""Add optional structured details for job postings."""

import sqlalchemy as sa
from alembic import op

revision = "0021_job_posting_details"
down_revision = "0020_project_amharic_cards"
branch_labels = None
depends_on = None

JOB_COLUMNS = (
    ("job_location", 120),
    ("job_location_am", 120),
    ("employment_type", 20),
    ("workplace_type", 20),
)


def upgrade():
    for name, length in JOB_COLUMNS:
        op.add_column("content_entries", sa.Column(name, sa.String(length), nullable=True))


def downgrade():
    for name, _ in reversed(JOB_COLUMNS):
        op.drop_column("content_entries", name)
