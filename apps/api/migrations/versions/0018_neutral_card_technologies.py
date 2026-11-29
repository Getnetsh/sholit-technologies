"""Use generic technology labels on the seeded concept project cards."""

from alembic import op

from app.content_defaults import neutral_technology_statements

revision = "0018_neutral_card_technologies"
down_revision = "0017_password_resets"
branch_labels = None
depends_on = None


def upgrade():
    for statement in neutral_technology_statements(op.get_bind().dialect.name):
        op.execute(statement)


def downgrade():
    pass
