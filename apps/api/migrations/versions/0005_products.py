"""Add the Sholit product registry."""

from datetime import datetime, timezone

import sqlalchemy as sa
from alembic import op

revision = "0005_products"
down_revision = "0004_amharic_content"
branch_labels = None
depends_on = None

PRODUCTS = (
    ("dagu", "Dagu", "dagu.sholit.com", "https://dagu.sholit.com"),
    ("yeneta", "Yeneta", "yeneta.sholit.com", "https://yeneta.sholit.com"),
    ("yeneguday", "Yeneguday", "yeneguday.sholit.com", "https://yeneguday.sholit.com"),
    ("melaex", "Melaex", "melaex.sholit.com", "https://melaex.sholit.com"),
    ("zmove", "Zmove", "zmove.sholit.com", "https://zmove.sholit.com"),
    ("zflow", "Zflow", "zflow.sholit.com", "https://zflow.sholit.com"),
    ("afalig", "Afalig", "afalig.sholit.com", "https://afalig.com"),
    ("sholgo", "SholGo", "sholgo.sholit.com", "https://sholgo.sholit.com"),
)


def upgrade():
    products = op.create_table(
        "products",
        sa.Column("slug", sa.String(80), primary_key=True),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("sholit_domain", sa.String(253), nullable=False),
        sa.Column("destination_url", sa.String(500), nullable=True),
        sa.Column("category", sa.String(80), nullable=True),
        sa.Column("tagline", sa.String(200), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("audience", sa.String(500), nullable=True),
        sa.Column("benefits", sa.JSON(), nullable=False),
        sa.Column("logo_url", sa.String(500), nullable=True),
        sa.Column("logo_alt", sa.String(200), nullable=True),
        sa.Column("image_url", sa.String(500), nullable=True),
        sa.Column("image_alt", sa.String(200), nullable=True),
        sa.Column("availability", sa.String(24), nullable=True),
        sa.Column("verified", sa.Boolean(), nullable=False),
        sa.Column("published", sa.Boolean(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE products ENABLE ROW LEVEL SECURITY")
    timestamp = datetime.now(timezone.utc)
    op.bulk_insert(products, [
        {"slug": slug, "name": name, "sholit_domain": domain, "destination_url": destination,
         "benefits": [], "verified": False, "published": True, "sort_order": order, "updated_at": timestamp}
        for order, (slug, name, domain, destination) in enumerate(PRODUCTS)
    ])


def downgrade():
    op.drop_table("products")
