"""Add resume metadata/extracted text and external AI endpoint configuration."""

import sqlalchemy as sa
from alembic import op

revision = "0024_careers_matching_and_ai_endpoints"
down_revision = "0023_inquiry_replies"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "application_resumes",
        sa.Column("filename", sa.String(255), nullable=False, server_default="resume.pdf"),
    )
    op.add_column(
        "application_resumes",
        sa.Column("content_type", sa.String(120), nullable=False, server_default="application/pdf"),
    )
    op.add_column(
        "application_resumes",
        sa.Column("file_size", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "application_resumes",
        sa.Column("extracted_text", sa.Text(), nullable=True),
    )

    op.create_table(
        "ai_endpoints",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("endpoint_url", sa.String(500), nullable=False),
        sa.Column("provider_type", sa.String(40), nullable=False),
        sa.Column("model_name", sa.String(120), nullable=True),
        sa.Column("api_key", sa.Text(), nullable=True),
        sa.Column("purpose", sa.String(40), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False),
        sa.Column("timeout_seconds", sa.Integer(), nullable=False),
        sa.Column("notes", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE ai_endpoints ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_table("ai_endpoints")
    op.drop_column("application_resumes", "extracted_text")
    op.drop_column("application_resumes", "file_size")
    op.drop_column("application_resumes", "content_type")
    op.drop_column("application_resumes", "filename")
