"""Card fields for content entries, and the concept projects the website used to hard-code.

The concepts are inserted once as ordinary project entries, so admins can edit, hide,
reorder, or delete them like any other project.
"""

import json

CARD_ICONS = frozenset({
    "code", "chip", "cloud", "shield", "data", "layers", "support", "pen", "vision", "rocket", "eye", "team",
    "globe", "bulb", "lock", "growth", "home", "bolt", "search", "message", "mail", "pin", "phone", "clock",
    "send", "grid", "screen", "calendar", "bus", "heart", "cart", "book",
})
CARD_COLORS = frozenset({"ocean", "sky", "violet", "teal", "indigo", "orchid"})
PROJECT_CATEGORIES = frozenset({"web", "mobile", "enterprise", "ai-data", "cloud", "platform"})
PROJECT_SECTIONS = frozenset({"case_study", "concept"})
CONCEPT_IMAGES = {"smart-commerce-platform": "/images/localized-commerce-concept.svg"}

NEW_COLUMNS = {
    "card_label": "VARCHAR(80)",
    "card_label_am": "VARCHAR(80)",
    "section": "VARCHAR(20)",
    "categories": "JSON",
    "technologies": "JSON",
    "icon": "VARCHAR(24)",
    "card_color": "VARCHAR(12)",
    "card_background": "VARCHAR(7)",
    "image_url": "VARCHAR(500)",
    "link_url": "VARCHAR(500)",
    "link_label": "VARCHAR(80)",
    "link_label_am": "VARCHAR(80)",
    "sort_order": "INTEGER NOT NULL DEFAULT 0",
}

CONCEPTS = [
    ("timetable-generator", "Timetable Generator", "Education", "calendar", "ocean", ["web", "enterprise"], "custom-software",
     "An academic scheduling concept for universities and colleges.",
     "An academic scheduling concept for universities and colleges.", ["Next.js", "FastAPI", "PostgreSQL"]),
    ("addisgo-platform", "AddisGo Platform", "Transportation", "bus", "sky", ["mobile", "platform"], "custom-software",
     "An urban mobility concept for route planning, live tracking, and digital ticketing.",
     "An urban mobility concept for route planning, live tracking, and digital ticketing.", ["React", "FastAPI", "Supabase"]),
    ("document-intelligence", "Document Intelligence", "Artificial Intelligence", "chip", "violet", ["ai-data", "enterprise"], "artificial-intelligence",
     "An AI concept for extracting information from documents and automating review.",
     "An AI concept for extracting information from documents and automating review.", ["Python", "PyTorch", "NLP"]),
    ("health-management-system", "Health Management System", "Healthcare", "heart", "teal", ["web", "enterprise"], "custom-software",
     "A platform concept for appointments, patient records, and care coordination.",
     "A platform concept for appointments, patient records, and care coordination.", ["React", "FastAPI", "PostgreSQL"]),
    ("business-analytics-hub", "Business Analytics Hub", "Data & Analytics", "growth", "indigo", ["ai-data", "cloud", "platform"], "data-analytics",
     "A dashboard concept for turning business data into actionable insights.",
     "A dashboard concept for turning business data into actionable insights.", ["Python", "Supabase", "Next.js"]),
    ("smart-commerce-platform", "Localized Commerce Experience", "E-Commerce Concept", "cart", "orchid", ["web", "platform"], "product-design",
     "A concept for a multilingual storefront that makes regional product, currency, delivery, and checkout choices clear.",
     "CONCEPT PORTFOLIO - an illustrative proposal, not a commissioned client delivery.\n\n"
     "THE OPPORTUNITY\n"
     "When an online store serves customers across regions, unfamiliar language, unclear delivery costs, and limited payment choices can make checkout feel uncertain. This concept explores a more transparent, locally relevant shopping journey; it does not describe a deployed product or measured client result.\n\n"
     "THE DESIGN DIRECTION\n"
     "- Let shoppers choose a language and region, and make those preferences easy to change.\n"
     "- Show regional pricing and delivery expectations before checkout.\n"
     "- Keep product discovery and checkout clear on small screens and with a keyboard.\n"
     "- Allow translated labels and longer text to fit without breaking the layout.\n"
     "- Select payment and fulfilment integrations only after each target market's needs are confirmed.\n\n"
     "WHAT A PROJECT COULD INCLUDE\n"
     "Market discovery, user journeys, an accessible storefront, catalog and checkout integration, and usability testing with representative customers.\n\n"
     "MEASURES TO VALIDATE - NOT RESULTS\n"
     "A real engagement could measure checkout completion, abandonment by device and market, localization errors, and customer support questions about payment or delivery.",
     ["Next.js", "FastAPI", "PostgreSQL", "Regional payments API"]),
]


def seed_statements(dialect: str, now):
    """Yield (sql, params): fill card fields on existing projects, then insert the concepts once."""
    p = "?" if dialect == "sqlite" else "%s"
    true = "1" if dialect == "sqlite" else "true"
    yield (
        "UPDATE content_entries SET section = 'case_study', icon = COALESCE(icon, 'code'), "
        "card_color = COALESCE(card_color, 'indigo'), card_label = COALESCE(card_label, 'Published case study') "
        "WHERE kind = 'projects' AND section IS NULL",
        (),
    )
    for order, (slug, title, sector, icon, color, categories, service, summary, body, technologies) in enumerate(CONCEPTS, start=100):
        yield (
            "INSERT INTO content_entries (kind, slug, title, summary, body, published, updated_at, card_label, section, "
            "categories, technologies, icon, card_color, image_url, link_url, link_label, sort_order) "
            f"SELECT 'projects', {p}, {p}, {p}, {p}, {true}, {p}, {p}, 'concept', {p}, {p}, {p}, {p}, {p}, {p}, 'Explore Related Service', {p} "
            f"WHERE NOT EXISTS (SELECT 1 FROM content_entries WHERE kind = 'projects' AND slug = {p})",
            (slug, title, summary, body, now, sector, json.dumps(categories), json.dumps(technologies), icon, color,
             CONCEPT_IMAGES.get(slug), f"/services/{service}", order, slug),
        )


# One-time refresh of the technology labels on two seeded concept cards.
def neutral_technology_statements(dialect: str):
    if dialect == "postgresql":
        comparison = "CAST(technologies AS JSONB) = CAST('{old}' AS JSONB)"
    elif dialect == "sqlite":
        comparison = "json(technologies) = json('{old}')"
    else:
        raise RuntimeError("Unsupported database dialect.")

    updates = (
        (
            "document-intelligence",
            ["Python", "PyTorch", "OpenAI"],
            ["Python", "PyTorch", "NLP"],
        ),
        (
            "smart-commerce-platform",
            ["Next.js", "Stripe", "PostgreSQL"],
            ["Next.js", "Payments", "PostgreSQL"],
        ),
    )

    for slug, old, new in updates:
        condition = comparison.format(old=json.dumps(old))
        yield (
            f"UPDATE content_entries SET technologies = '{json.dumps(new)}' "
            f"WHERE kind = 'projects' AND slug = '{slug}' "
            f"AND {condition}"
        )
