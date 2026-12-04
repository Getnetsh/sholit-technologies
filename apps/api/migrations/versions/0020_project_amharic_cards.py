"""Backfill Amharic card copy for seeded concept projects."""

from alembic import op

from app.content_defaults import localized_concept_statements

revision = "0020_project_amharic_cards"
down_revision = "0019_repair_concept_json"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    for statement, params in localized_concept_statements(bind.dialect.name):
        bind.exec_driver_sql(statement, params)


def downgrade():
    pass
