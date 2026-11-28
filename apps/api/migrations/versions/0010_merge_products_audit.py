"""Merge product registry and enterprise migration histories."""

revision = "0010_merge_products_audit"

down_revision = (
    "0007_audit_logs",
    "0009_product_landing_pages",
)

branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    pass
