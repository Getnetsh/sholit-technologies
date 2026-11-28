"""Make product landing links admin controlled."""

import sqlalchemy as sa
from alembic import op

revision = "0007_product_external_links"
down_revision = "0006_product_archive"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "products",
        sa.Column("external_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    # This product is an adult dating service and should not be linked from a directory
    # intended for a general audience that includes minors.
    op.execute("UPDATE products SET external_enabled = false WHERE slug = 'yeneguday'")


def downgrade():
    op.drop_column("products", "external_enabled")
