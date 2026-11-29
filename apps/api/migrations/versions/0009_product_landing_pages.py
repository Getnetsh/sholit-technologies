"""Mark the existing Yeneta, ZMove, and ZFlow sites as available."""

from alembic import op

revision = "0009_product_landing_pages"
down_revision = "0008_product_landing_pages"
branch_labels = None
depends_on = None


def upgrade():
    op.execute(
        "UPDATE products SET landing_page_available = true "
        "WHERE slug IN ('yeneta', 'zmove', 'zflow') AND destination_url IS NOT NULL"
    )


def downgrade():
    op.execute(
        "UPDATE products SET landing_page_available = false "
        "WHERE slug IN ('yeneta', 'zmove', 'zflow')"
    )
