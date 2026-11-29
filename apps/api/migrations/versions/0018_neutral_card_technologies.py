"""Use generic technology labels on the seeded concept project cards."""

from alembic import op

from app.content_defaults import NEUTRAL_TECHNOLOGY_STATEMENTS

revision = "0018_neutral_card_technologies"
down_revision = "0017_password_resets"
branch_labels = None
depends_on = None


def upgrade():
    for statement in NEUTRAL_TECHNOLOGY_STATEMENTS:
        op.execute(statement)


def downgrade():
    pass
