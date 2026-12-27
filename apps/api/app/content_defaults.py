"""Card fields for content entries, and the concept projects the website used to hard-code.

The concepts are inserted once as ordinary project entries, so admins can edit, hide,
reorder, or delete them like any other project.
"""

import hashlib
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
    "job_location": "VARCHAR(120)",
    "job_location_am": "VARCHAR(120)",
    "employment_type": "VARCHAR(20)",
    "workplace_type": "VARCHAR(20)",
    "expires_on": "DATE",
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
     "An academic scheduling concept for universities and colleges.", ["Next.js", "FastAPI", "PostgreSQL"],
     "የጊዜ ሰሌዳ አዘጋጅ", "ለዩኒቨርሲቲዎችና ኮሌጆች የትምህርት መርሐ ግብር ለማዘጋጀት የቀረበ ምሳሌ ሀሳብ።", "ትምህርት", "ተዛማጅ አገልግሎትን ያስሱ"),
    ("addisgo-platform", "AddisGo Platform", "Transportation", "bus", "sky", ["mobile", "platform"], "custom-software",
     "An urban mobility concept for route planning, live tracking, and digital ticketing.",
     "An urban mobility concept for route planning, live tracking, and digital ticketing.", ["React", "FastAPI", "Supabase"],
     "አዲስጎ መድረክ", "የመንገድ እቅድ፣ ቀጥታ ክትትል እና ዲጂታል ትኬትን የሚያካትት የከተማ ተንቀሳቃሽነት ምሳሌ ሀሳብ።", "ትራንስፖርት", "ተዛማጅ አገልግሎትን ያስሱ"),
    ("document-intelligence", "Document Intelligence", "Artificial Intelligence", "chip", "violet", ["ai-data", "enterprise"], "artificial-intelligence",
     "An AI concept for extracting information from documents and automating review.",
     "An AI concept for extracting information from documents and automating review.", ["Python", "PyTorch", "NLP"],
     "የሰነድ መረጃ ትንተና", "ከሰነዶች መረጃ ለማውጣት እና ግምገማን ራስ-ሰር ለማድረግ የቀረበ የAI ምሳሌ ሀሳብ።", "ሰው ሰራሽ አስተውሎት", "ተዛማጅ አገልግሎትን ያስሱ"),
    ("health-management-system", "Health Management System", "Healthcare", "heart", "teal", ["web", "enterprise"], "custom-software",
     "A platform concept for appointments, patient records, and care coordination.",
     "A platform concept for appointments, patient records, and care coordination.", ["React", "FastAPI", "PostgreSQL"],
     "የጤና አስተዳደር ሥርዓት", "ለቀጠሮዎች፣ የታካሚ መዝገቦች እና የእንክብካቤ ቅንጅት የሚያገለግል የመድረክ ምሳሌ ሀሳብ።", "ጤና አጠባበቅ", "ተዛማጅ አገልግሎትን ያስሱ"),
    ("business-analytics-hub", "Business Analytics Hub", "Data & Analytics", "growth", "indigo", ["ai-data", "cloud", "platform"], "data-analytics",
     "A dashboard concept for turning business data into actionable insights.",
     "A dashboard concept for turning business data into actionable insights.", ["Python", "Supabase", "Next.js"],
     "የንግድ ትንተና ማዕከል", "የንግድ መረጃን ወደ ተግባራዊ ግንዛቤ ለመቀየር የቀረበ የዳሽቦርድ ምሳሌ ሀሳብ።", "መረጃ እና ትንተና", "ተዛማጅ አገልግሎትን ያስሱ"),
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
     ["Next.js", "FastAPI", "PostgreSQL", "Regional payments API"],
     "የክልል ሁኔታዎችን የሚያሟላ የንግድ ተሞክሮ",
     "ምርቶችን፣ ዋጋን፣ ማድረስን እና ክፍያን በክልል ለማቀላጠፍ የቀረበ ባለብዙ ቋንቋ የመስመር ላይ ሱቅ ምሳሌ ሀሳብ።",
     "የኢ-ኮሜርስ ምሳሌ", "ተዛማጅ አገልግሎትን ያስሱ"),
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
    for order, concept in enumerate(CONCEPTS, start=100):
        slug, title, sector, icon, color, categories, service, summary, body, technologies = concept[:10]
        yield (
            "INSERT INTO content_entries (kind, slug, title, summary, body, published, updated_at, card_label, section, "
            "categories, technologies, icon, card_color, image_url, link_url, link_label, sort_order) "
            f"SELECT 'projects', {p}, {p}, {p}, {p}, {true}, {p}, {p}, 'concept', {p}, {p}, {p}, {p}, {p}, {p}, 'Explore Related Service', {p} "
            f"WHERE NOT EXISTS (SELECT 1 FROM content_entries WHERE kind = 'projects' AND slug = {p})",
            (slug, title, summary, body, now, sector, json.dumps(categories), json.dumps(technologies), icon, color,
             CONCEPT_IMAGES.get(slug), f"/services/{service}", order, slug),
        )
    yield from localized_concept_statements(dialect)


def localized_concept_statements(dialect: str):
    p = "?" if dialect == "sqlite" else "%s"
    for concept in CONCEPTS:
        slug = concept[0]
        title_am, summary_am, card_label_am, link_label_am = concept[10:]
        yield (
            "UPDATE content_entries SET "
            f"title_am = COALESCE(NULLIF(title_am, ''), {p}), "
            f"summary_am = COALESCE(NULLIF(summary_am, ''), {p}), "
            f"card_label_am = COALESCE(NULLIF(card_label_am, ''), {p}), "
            f"link_label_am = COALESCE(NULLIF(link_label_am, ''), {p}) "
            f"WHERE kind = 'projects' AND slug = {p}",
            (title_am, summary_am, card_label_am, link_label_am, slug),
        )


# One-time refresh of the technology labels on two seeded concept cards. The original seed lists
# are identified by a SHA-256 fingerprint of their compact JSON, so only untouched seeds change:
# admin edits, newer seeds and any JSON spacing are handled the same on SQLite and PostgreSQL.
LEGACY_TECHNOLOGIES = {
    "document-intelligence": (
        "862e6daec7bde9631e76abfbd59ee6e76f626af4ea8d74a9a5e43d1c81ba3bb6", ["Python", "PyTorch", "NLP"]),
    "smart-commerce-platform": (
        "bf0f0dd76f1d6bb8038011f2de0f1242c6ca9ca9752d212644c40a9bb4c39279", ["Next.js", "Payments", "PostgreSQL"]),
}
NEUTRAL_COMMERCE_TECHNOLOGIES = LEGACY_TECHNOLOGIES["smart-commerce-platform"][1]


def technology_fingerprint(value) -> str | None:
    """SHA-256 of a technology list in compact JSON; accepts a JSON string or an already-parsed list."""
    try:
        parsed = json.loads(value) if isinstance(value, (str, bytes)) else value
    except ValueError:
        return None
    if not isinstance(parsed, list):
        return None
    return hashlib.sha256(json.dumps(parsed, separators=(",", ":")).encode()).hexdigest()


def neutralize_legacy_technologies(connection) -> None:
    """Swap the original seed technology lists for generic labels. Works with any SQLAlchemy connection."""
    import sqlalchemy as sa

    value = "CAST(:technologies AS JSON)" if connection.dialect.name == "postgresql" else ":technologies"
    rows = connection.execute(sa.text(
        "SELECT slug, technologies FROM content_entries WHERE kind = 'projects' AND slug IN (:first, :second)"
    ), {"first": "document-intelligence", "second": "smart-commerce-platform"}).all()
    for slug, technologies in rows:
        fingerprint, replacement = LEGACY_TECHNOLOGIES[slug]
        if technology_fingerprint(technologies) == fingerprint:
            connection.execute(sa.text(
                f"UPDATE content_entries SET technologies = {value} WHERE kind = 'projects' AND slug = :slug"
            ), {"technologies": json.dumps(replacement), "slug": slug})
