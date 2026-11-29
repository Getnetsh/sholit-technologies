"""Use generic technology labels on the seeded concept project cards."""

from alembic import op

from app.content_defaults import neutralize_legacy_technologies

revision = "0018_neutral_card_technologies"
down_revision = "0017_password_resets"
branch_labels = None
depends_on = None


def upgrade():
    neutralize_legacy_technologies(op.get_bind())


def downgrade():
    pass
