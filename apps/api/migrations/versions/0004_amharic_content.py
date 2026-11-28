"""Add optional Amharic translations for published content."""

import sqlalchemy as sa
from alembic import op

revision = "0004_amharic_content"
down_revision = "0003_resumes"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("content_entries", sa.Column("title_am", sa.String(160), nullable=True))
    op.add_column("content_entries", sa.Column("summary_am", sa.String(500), nullable=True))
    op.add_column("content_entries", sa.Column("body_am", sa.Text(), nullable=True))


def downgrade():
    op.drop_column("content_entries", "body_am")
    op.drop_column("content_entries", "summary_am")
    op.drop_column("content_entries", "title_am")
