"""Point Yeneguday at its own domain. Its public link stays off until an admin enables it."""

from alembic import op

revision = "0013_yeneguday_domain"
down_revision = "0012_staff_logins"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("UPDATE products SET destination_url = 'https://yeneguday.com' WHERE slug = 'yeneguday'")


def downgrade():
    op.execute("UPDATE products SET destination_url = 'https://yeneguday.sholit.com' WHERE slug = 'yeneguday'")
