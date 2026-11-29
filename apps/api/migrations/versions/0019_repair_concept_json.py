"""Repair skipped commerce updates using JSON-aware comparisons."""

from datetime import datetime, timezone

import sqlalchemy as sa
from alembic import op

revision = "0019_repair_concept_json"
down_revision = "0018_localized_commerce_concept"
branch_labels = None
depends_on = None

SUMMARY = (
    "A concept for a multilingual storefront that makes regional product, currency, "
    "delivery, and checkout choices clear."
)
BODY = (
    "CONCEPT PORTFOLIO - an illustrative proposal, not a commissioned client delivery.\n\n"
    "THE OPPORTUNITY\n"
    "When an online store serves customers across regions, unfamiliar language, unclear delivery costs, "
    "and limited payment choices can make checkout feel uncertain. This concept explores a more transparent, "
    "locally relevant shopping journey; it does not describe a deployed product or measured client result.\n\n"
    "THE DESIGN DIRECTION\n"
    "- Let shoppers choose a language and region, and make those preferences easy to change.\n"
    "- Show regional pricing and delivery expectations before checkout.\n"
    "- Keep product discovery and checkout clear on small screens and with a keyboard.\n"
    "- Allow translated labels and longer text to fit without breaking the layout.\n"
    "- Select payment and fulfilment integrations only after each target market's needs are confirmed.\n\n"
    "WHAT A PROJECT COULD INCLUDE\n"
    "Market discovery, user journeys, an accessible storefront, catalog and checkout integration, "
    "and usability testing with representative customers.\n\n"
    "MEASURES TO VALIDATE - NOT RESULTS\n"
    "A real engagement could measure checkout completion, abandonment by device and market, localization errors, "
    "and customer support questions about payment or delivery."
)


def upgrade():
    bind = op.get_bind()

    if bind.dialect.name == "postgresql":
        technology_condition = (
            "CAST(technologies AS JSONB) IN "
            "(CAST(:old_technologies AS JSONB), "
            "CAST(:neutral_technologies AS JSONB))"
        )
    elif bind.dialect.name == "sqlite":
        technology_condition = (
            "json(technologies) IN "
            "(json(:old_technologies), json(:neutral_technologies))"
        )
    else:
        raise RuntimeError("Unsupported database dialect.")


    neutral_updates = (
        (
            "document-intelligence",
            '["Python", "PyTorch", "OpenAI"]',
            ["Python", "PyTorch", "NLP"],
        ),
        (
            "smart-commerce-platform",
            '["Next.js", "Stripe", "PostgreSQL"]',
            ["Next.js", "Payments", "PostgreSQL"],
        ),
    )

    if bind.dialect.name == "postgresql":
        neutral_condition = (
            "CAST(technologies AS JSONB) = "
            "CAST(:previous AS JSONB)"
        )
    else:
        neutral_condition = (
            "json(technologies) = json(:previous)"
        )

    for slug, previous, replacement in neutral_updates:
        bind.execute(
            sa.text(
                "UPDATE content_entries "
                "SET technologies = :replacement "
                "WHERE kind = 'projects' AND slug = :slug "
                f"AND {neutral_condition}"
            ).bindparams(
                sa.bindparam("replacement", type_=sa.JSON)
            ),
            {
                "slug": slug,
                "previous": previous,
                "replacement": replacement,
            },
        )

    bind.execute(
        sa.text(
            "UPDATE content_entries SET title = :title, summary = :summary, body = :body, "
            "card_label = :card_label, technologies = :technologies, image_url = :image_url, updated_at = :updated_at "
            "WHERE kind = 'projects' AND slug = :slug AND title = :old_title "
            "AND summary = :old_summary AND body = :old_body AND card_label = :old_card_label "
            f"AND {technology_condition} AND image_url IS NULL"
        ).bindparams(sa.bindparam("technologies", type_=sa.JSON)),
        {
            "title": "Localized Commerce Experience",
            "summary": SUMMARY,
            "body": BODY,
            "card_label": "E-Commerce Concept",
            "technologies": ["Next.js", "FastAPI", "PostgreSQL", "Regional payments API"],
            "image_url": "/images/localized-commerce-concept.svg",
            "updated_at": datetime.now(timezone.utc),
            "slug": "smart-commerce-platform",
            "old_title": "Smart Commerce Platform",
            "old_summary": "An e-commerce concept for catalog management, payments, and order tracking.",
            "old_body": "An e-commerce concept for catalog management, payments, and order tracking.",
            "old_card_label": "E-Commerce",
            "old_technologies": '["Next.js", "Stripe", "PostgreSQL"]',
            "neutral_technologies": '["Next.js", "Payments", "PostgreSQL"]',
        },
    )


def downgrade():
    pass
