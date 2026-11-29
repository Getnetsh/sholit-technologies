"""Track whether a product has a public landing page yet."""

import sqlalchemy as sa
from alembic import op

revision = "0008_product_landing_pages"
down_revision = "0007_product_external_links"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "products",
        sa.Column("landing_page_available", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    # Existing products with a confirmed public landing page keep their direct links.
    op.execute(
        "UPDATE products SET landing_page_available = true "
        "WHERE slug IN ('dagu', 'melaex', 'afalig', 'yeneguday')"
    )


def downgrade():
    op.drop_column("products", "landing_page_available")
