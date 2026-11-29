"""Add archive and restore state to product registry entries."""

import sqlalchemy as sa
from alembic import op

revision = "0006_product_archive"
down_revision = "0005_products"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("products", sa.Column("archived", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    op.drop_column("products", "archived")
