"""Point Yeneguday back at yeneguday.sholit.com, its real address."""

from alembic import op

revision = "0014_yeneguday_sholit_domain"
down_revision = "0013_yeneguday_domain"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("UPDATE products SET destination_url = 'https://yeneguday.sholit.com' WHERE slug = 'yeneguday'")


def downgrade():
    op.execute("UPDATE products SET destination_url = 'https://yeneguday.com' WHERE slug = 'yeneguday'")
