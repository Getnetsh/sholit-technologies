"""Editable project cards, and the concept projects moved from code into the database."""

from datetime import datetime, timezone

import sqlalchemy as sa
from alembic import op

from app.content_defaults import seed_statements

revision = "0016_project_cards"
down_revision = "0015_product_card_fields"
branch_labels = None
depends_on = None

COLUMNS = (
    ("card_label", sa.String(length=80)),
    ("card_label_am", sa.String(length=80)),
    ("section", sa.String(length=20)),
    ("categories", sa.JSON()),
    ("technologies", sa.JSON()),
    ("icon", sa.String(length=24)),
    ("card_color", sa.String(length=12)),
    ("card_background", sa.String(length=7)),
    ("image_url", sa.String(length=500)),
    ("link_url", sa.String(length=500)),
    ("link_label", sa.String(length=80)),
    ("link_label_am", sa.String(length=80)),
)


def upgrade():
    for name, column_type in COLUMNS:
        op.add_column("content_entries", sa.Column(name, column_type, nullable=True))
    op.add_column("content_entries", sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"))
    bind = op.get_bind()
    now = datetime.now(timezone.utc)
    if bind.dialect.name == "sqlite":
        now = now.strftime("%Y-%m-%d %H:%M:%S.%f")
    for statement, params in seed_statements(bind.dialect.name, now):
        bind.exec_driver_sql(statement, params)


def downgrade():
    op.execute("DELETE FROM content_entries WHERE kind = 'projects' AND section = 'concept'")
    op.drop_column("content_entries", "sort_order")
    for name, _ in reversed(COLUMNS):
        op.drop_column("content_entries", name)
