"""Editable product card fields, uploaded images, and backfill of the old hard-coded card content."""

import sqlalchemy as sa
from alembic import op

from app.product_defaults import backfill_statements

revision = "0015_product_card_fields"
down_revision = "0014_yeneguday_sholit_domain"
branch_labels = None
depends_on = None

COLUMNS = (
    ("description_am", sa.Text()),
    ("tagline_am", sa.String(length=200)),
    ("category_am", sa.String(length=80)),
    ("benefits_am", sa.JSON()),
    ("cta_label", sa.String(length=80)),
    ("cta_label_am", sa.String(length=80)),
    ("card_background", sa.String(length=7)),
)


def upgrade():
    for name, column_type in COLUMNS:
        op.add_column("products", sa.Column(name, column_type, nullable=True))
    op.create_table(
        "media_files",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("content_type", sa.String(length=40), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TABLE media_files ENABLE ROW LEVEL SECURITY")
    for statement, params in backfill_statements(bind.dialect.name):
        bind.exec_driver_sql(statement, params)


def downgrade():
    op.drop_table("media_files")
    for name, _ in reversed(COLUMNS):
        op.drop_column("products", name)
