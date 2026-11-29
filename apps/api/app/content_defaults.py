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
     "An academic scheduling concept for universities and colleges.", ["Next.js", "FastAPI", "PostgreSQL"]),
    ("addisgo-platform", "AddisGo Platform", "Transportation", "bus", "sky", ["mobile", "platform"], "custom-software",
     "An urban mobility concept for route planning, live tracking, and digital ticketing.", ["React", "FastAPI", "Supabase"]),
    ("document-intelligence", "Document Intelligence", "Artificial Intelligence", "chip", "violet", ["ai-data", "enterprise"], "artificial-intelligence",
     "An AI concept for extracting information from documents and automating review.", ["Python", "PyTorch", "NLP"]),
    ("health-management-system", "Health Management System", "Healthcare", "heart", "teal", ["web", "enterprise"], "custom-software",
     "A platform concept for appointments, patient records, and care coordination.", ["React", "FastAPI", "PostgreSQL"]),
    ("business-analytics-hub", "Business Analytics Hub", "Data & Analytics", "growth", "indigo", ["ai-data", "cloud", "platform"], "data-analytics",
     "A dashboard concept for turning business data into actionable insights.", ["Python", "Supabase", "Next.js"]),
    ("smart-commerce-platform", "Smart Commerce Platform", "E-Commerce", "cart", "orchid", ["web", "platform"], "product-design",
     "An e-commerce concept for catalog management, payments, and order tracking.", ["Next.js", "Payments", "PostgreSQL"]),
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
    for order, (slug, title, sector, icon, color, categories, service, summary, technologies) in enumerate(CONCEPTS, start=100):
        yield (
            "INSERT INTO content_entries (kind, slug, title, summary, body, published, updated_at, card_label, section, "
            "categories, technologies, icon, card_color, link_url, link_label, sort_order) "
            f"SELECT 'projects', {p}, {p}, {p}, {p}, {true}, {p}, {p}, 'concept', {p}, {p}, {p}, {p}, {p}, 'Explore Related Service', {p} "
            f"WHERE NOT EXISTS (SELECT 1 FROM content_entries WHERE kind = 'projects' AND slug = {p})",
            (slug, title, summary, summary, now, sector, json.dumps(categories), json.dumps(technologies), icon, color,
             f"/services/{service}", order, slug),
        )


# One-time refresh of the technology labels on two seeded concept cards.
NEUTRAL_TECHNOLOGY_STATEMENTS = (
    "UPDATE content_entries SET technologies = '[\"Python\", \"PyTorch\", \"NLP\"]' "
    "WHERE kind = 'projects' AND slug = 'document-intelligence'",
    "UPDATE content_entries SET technologies = '[\"Next.js\", \"Payments\", \"PostgreSQL\"]' "
    "WHERE kind = 'projects' AND slug = 'smart-commerce-platform'",
)
