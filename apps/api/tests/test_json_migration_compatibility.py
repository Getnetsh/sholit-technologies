import json

import pytest
from sqlalchemy import create_engine

from app import content, content_defaults, inquiries

# Stand-ins for the original seed lists; the migration recognises them by fingerprint.
LEGACY_COMMERCE = ["Next.js", "Legacy Payments", "PostgreSQL"]
LEGACY_AI = ["Python", "PyTorch", "Legacy Model API"]


@pytest.fixture(autouse=True)
def legacy_fingerprints(monkeypatch):
    monkeypatch.setattr(content_defaults, "LEGACY_TECHNOLOGIES", {
        "document-intelligence": (content_defaults.technology_fingerprint(LEGACY_AI), ["Python", "PyTorch", "NLP"]),
        "smart-commerce-platform": (content_defaults.technology_fingerprint(LEGACY_COMMERCE),
                                    ["Next.js", "Payments", "PostgreSQL"]),
    })


@pytest.mark.parametrize(
    "technologies",
    [
        json.dumps(LEGACY_COMMERCE, separators=(",", ":")),
        json.dumps(LEGACY_COMMERCE),
        '["Next.js","Payments","PostgreSQL"]',
        '["Next.js", "Payments", "PostgreSQL"]',
    ],
)
def test_commerce_migration_accepts_json_formats(
    monkeypatch, technologies
):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)

    try:
        inquiries.initialize_local_database()

        old_summary = (
            "An e-commerce concept for catalog management, "
            "payments, and order tracking."
        )

        with engine.begin() as connection:
            connection.exec_driver_sql(
                "UPDATE content_entries SET title = ?, summary = ?, "
                "body = ?, card_label = ?, technologies = ?, "
                "image_url = NULL "
                "WHERE kind = 'projects' "
                "AND slug = 'smart-commerce-platform'",
                (
                    "Smart Commerce Platform",
                    old_summary,
                    old_summary,
                    "E-Commerce",
                    technologies,
                ),
            )

            connection.exec_driver_sql(
                "DELETE FROM sholit_data_migrations "
                "WHERE revision IN (?, ?)",
                (
                    "0018_neutral_card_technologies",
                    "0018_localized_commerce_concept",
                ),
            )

        inquiries.initialize_local_database()

        project = content.public_entry(
            "projects", "smart-commerce-platform"
        )

        assert project.title == "Localized Commerce Experience"
        assert project.technologies == [
            "Next.js",
            "FastAPI",
            "PostgreSQL",
            "Regional payments API",
        ]

        assert project.image_url == (
            "/images/localized-commerce-concept.svg"
        )

    finally:
        engine.dispose()


def test_neutral_migration_preserves_custom_technologies(
    monkeypatch,
):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)

    try:
        inquiries.initialize_local_database()

        custom = ["Python", "Custom AI Framework"]

        with engine.begin() as connection:
            connection.exec_driver_sql(
                "UPDATE content_entries SET technologies = ? "
                "WHERE kind = 'projects' "
                "AND slug = 'document-intelligence'",
                (json.dumps(custom),),
            )

            connection.exec_driver_sql(
                "DELETE FROM sholit_data_migrations "
                "WHERE revision = ?",
                ("0018_neutral_card_technologies",),
            )

        inquiries.initialize_local_database()

        project = content.public_entry(
            "projects", "document-intelligence"
        )

        assert project.technologies == custom

    finally:
        engine.dispose()


@pytest.mark.parametrize(
    "customized",
    [False, True],
)
def test_forward_repair_existing_database(
    monkeypatch, customized
):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)

    try:
        inquiries.initialize_local_database()

        old_summary = (
            "An e-commerce concept for catalog management, "
            "payments, and order tracking."
        )

        summary = (
            "Administrator-customized summary"
            if customized else old_summary
        )

        ai_technologies = (
            ["Python", "PyTorch", "ONNX"]
            if customized
            else LEGACY_AI
        )

        with engine.begin() as connection:
            connection.exec_driver_sql(
                "UPDATE content_entries SET title = ?, summary = ?, "
                "body = ?, card_label = ?, technologies = ?, "
                "image_url = NULL "
                "WHERE kind = 'projects' "
                "AND slug = 'smart-commerce-platform'",
                (
                    "Smart Commerce Platform",
                    summary,
                    old_summary,
                    "E-Commerce",
                    '["Next.js","Payments","PostgreSQL"]',
                ),
            )

            connection.exec_driver_sql(
                "UPDATE content_entries SET technologies = ? "
                "WHERE kind = 'projects' "
                "AND slug = 'document-intelligence'",
                (json.dumps(ai_technologies, separators=(",", ":")),),
            )

            # Keep both original migration markers.
            for revision in (
                "0018_neutral_card_technologies",
                "0018_localized_commerce_concept",
            ):
                assert connection.exec_driver_sql(
                    "SELECT 1 FROM sholit_data_migrations "
                    "WHERE revision = ?",
                    (revision,),
                ).first() is not None

            # Only the forward repair must execute.
            connection.exec_driver_sql(
                "DELETE FROM sholit_data_migrations "
                "WHERE revision = ?",
                ("0019_repair_concept_json",),
            )

        inquiries.initialize_local_database()

        project = content.public_entry(
            "projects", "smart-commerce-platform"
        )

        ai_project = content.public_entry(
            "projects", "document-intelligence"
        )

        if customized:
            assert project.title == "Smart Commerce Platform"
            assert project.summary == summary
            assert project.technologies == [
                "Next.js", "Payments", "PostgreSQL"
            ]
            assert ai_project.technologies == ai_technologies
        else:
            assert project.title == "Localized Commerce Experience"
            assert project.image_url == (
                "/images/localized-commerce-concept.svg"
            )
            assert project.technologies == [
                "Next.js",
                "FastAPI",
                "PostgreSQL",
                "Regional payments API",
            ]
            assert ai_project.technologies == [
                "Python", "PyTorch", "NLP"
            ]

        # Repeated initialization must remain safe.
        inquiries.initialize_local_database()

        with engine.connect() as connection:
            count = connection.exec_driver_sql(
                "SELECT COUNT(*) FROM sholit_data_migrations "
                "WHERE revision = ?",
                ("0019_repair_concept_json",),
            ).scalar_one()

            assert count == 1

    finally:
        engine.dispose()
