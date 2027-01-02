import os
from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import JSON, DateTime, ForeignKey, String, Text, Uuid, create_engine, inspect, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from app.notifications import InquiryKind, confirm_to_visitor, notify_staff

router = APIRouter(prefix="/api/v1", tags=["inquiries"])
engine = create_engine(os.getenv("DATABASE_URL", "sqlite:///./sholit.db"), pool_pre_ping=True)

ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
Message = Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=5000)]
Email = Annotated[str, StringConstraints(
    strip_whitespace=True,
    max_length=254,
    pattern=r"^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$",
)]


class Base(DeclarativeBase):
    pass


class Submission(Base):
    __tablename__ = "submissions"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    kind: Mapped[str] = mapped_column(String(24), index=True)
    reference_code: Mapped[str | None] = mapped_column(String(32), unique=True, index=True, nullable=True)
    details: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class InquiryResponse(Base):
    __tablename__ = "inquiry_replies"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    inquiry_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("submissions.id", ondelete="CASCADE"), index=True
    )
    resend_email_id: Mapped[str] = mapped_column(String(64), unique=True)
    from_address: Mapped[str] = mapped_column(String(254))
    subject: Mapped[str] = mapped_column(String(500))
    body: Mapped[str] = mapped_column(Text)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Inquiry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: ShortText
    email: Email
    company: ShortText | None = None
    consent: Literal[True]


class Contact(Inquiry):
    telephone: ShortText | None = None
    service: ShortText | None = None
    subject: ShortText
    message: Message


class Project(Inquiry):
    telephone: ShortText | None = None
    project_type: ShortText
    requirements: Message
    budget: ShortText | None = None
    timeline: ShortText | None = None


class Receipt(BaseModel):
    reference: UUID
    reference_code: str | None = None


def store(kind: str, inquiry: Inquiry) -> Receipt:
    reference = uuid4()
    try:
        with Session(engine) as session, session.begin():
            submission = Submission(
                id=reference,
                kind=kind,
                details=inquiry.model_dump(mode="json"),
                created_at=datetime.now(timezone.utc),
            )

            session.add(submission)

            if kind in {"contact", "project"}:
                from app.crm_service import capture_submission

                capture_submission(session, submission)
    except SQLAlchemyError:
        raise HTTPException(503, "Submission storage is currently unavailable.") from None
    return Receipt(reference=reference)


@router.post("/contact", response_model=Receipt, status_code=201)
def contact(inquiry: Contact, background_tasks: BackgroundTasks) -> Receipt:
    return store_and_notify("contact", inquiry, background_tasks)


@router.post("/project-inquiries", response_model=Receipt, status_code=201)
def request_project(inquiry: Project, background_tasks: BackgroundTasks) -> Receipt:
    return store_and_notify("project", inquiry, background_tasks)


def store_and_notify(kind: InquiryKind, inquiry: Inquiry, background_tasks: BackgroundTasks) -> Receipt:
    receipt = store(kind, inquiry)
    background_tasks.add_task(notify_staff, kind, receipt.reference)
    background_tasks.add_task(confirm_to_visitor, kind, receipt.reference, inquiry.name, inquiry.email)
    return receipt


def initialize_local_database() -> None:
    if engine.url.get_backend_name() == "sqlite":
        from app import (  # Register all local tables before create_all.
            ai_endpoints,
            audit_models,
            careers,
            content,
            crm_models,
            local_auth,
            media,
            pm_models,
            products,
            site_blocks,
            staff_support,
        )
        from app.product_defaults import NEW_COLUMNS, backfill_statements
        from app import content_defaults

        had_product_table = inspect(engine).has_table("products")
        Base.metadata.create_all(engine)
        if not had_product_table:
            products.seed_initial_products()
        columns = {column["name"] for column in inspect(engine).get_columns("content_entries")}
        translations = {
            "title_am": "VARCHAR(160)",
            "summary_am": "VARCHAR(500)",
            "body_am": "TEXT",
        }
        with engine.begin() as connection:
            for name, column_type in translations.items():
                if name not in columns:
                    connection.exec_driver_sql(f"ALTER TABLE content_entries ADD COLUMN {name} {column_type}")
            product_columns = {column["name"] for column in inspect(connection).get_columns("products")}
            if "archived" not in product_columns:
                connection.exec_driver_sql("ALTER TABLE products ADD COLUMN archived BOOLEAN NOT NULL DEFAULT 0")
            if "external_enabled" not in product_columns:
                connection.exec_driver_sql("ALTER TABLE products ADD COLUMN external_enabled BOOLEAN NOT NULL DEFAULT 1")
                connection.exec_driver_sql("UPDATE products SET external_enabled = 0 WHERE slug = 'yeneguday'")
            entry_columns = {column["name"] for column in inspect(connection).get_columns("content_entries")}
            for name, column_type in content_defaults.NEW_COLUMNS.items():
                if name not in entry_columns:
                    connection.exec_driver_sql(f"ALTER TABLE content_entries ADD COLUMN {name} {column_type}")
            for name, column_type in NEW_COLUMNS.items():
                if name not in product_columns:
                    connection.exec_driver_sql(f"ALTER TABLE products ADD COLUMN {name} {column_type}")
            if "landing_page_available" not in product_columns:
                connection.exec_driver_sql("ALTER TABLE products ADD COLUMN landing_page_available BOOLEAN NOT NULL DEFAULT 0")
                connection.exec_driver_sql(
                    "UPDATE products SET landing_page_available = 1 "
                    "WHERE slug IN ('dagu', 'melaex', 'afalig', 'yeneguday', 'yeneta', 'zmove', 'zflow')"
                )
            resume_columns = {column["name"] for column in inspect(connection).get_columns("application_resumes")}
            resume_additions = {
                "filename": "VARCHAR(255) NOT NULL DEFAULT 'resume.pdf'",
                "content_type": "VARCHAR(120) NOT NULL DEFAULT 'application/pdf'",
                "file_size": "INTEGER NOT NULL DEFAULT 0",
                "extracted_text": "TEXT",
            }
            for name, column_type in resume_additions.items():
                if name not in resume_columns:
                    connection.exec_driver_sql(f"ALTER TABLE application_resumes ADD COLUMN {name} {column_type}")
            submission_columns = {column["name"] for column in inspect(connection).get_columns("submissions")}
            if "reference_code" not in submission_columns:
                connection.exec_driver_sql("ALTER TABLE submissions ADD COLUMN reference_code VARCHAR(32)")
            connection.exec_driver_sql(
                "CREATE UNIQUE INDEX IF NOT EXISTS ix_submissions_reference_code ON submissions (reference_code)"
            )
            # Apply this data repair once to existing SQLite deployments. Later admin changes
            # to the landing-page switch must remain authoritative across restarts.
            connection.exec_driver_sql(
                "CREATE TABLE IF NOT EXISTS sholit_data_migrations "
                "(revision VARCHAR(80) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
            )
            revision = "0009_product_landing_pages"
            already_applied = connection.exec_driver_sql(
                "SELECT 1 FROM sholit_data_migrations WHERE revision = ?", (revision,)
            ).first()
            if not already_applied:
                connection.exec_driver_sql(
                    "UPDATE products SET landing_page_available = 1 "
                    "WHERE slug IN ('yeneta', 'zmove', 'zflow') AND destination_url IS NOT NULL"
                )
                connection.exec_driver_sql(
                    "INSERT INTO sholit_data_migrations (revision) VALUES (?)", (revision,)
                )
            revision = "0016_project_cards"
            already_applied = connection.exec_driver_sql(
                "SELECT 1 FROM sholit_data_migrations WHERE revision = ?", (revision,)
            ).first()
            if not already_applied:
                for statement, params in content_defaults.seed_statements("sqlite", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f")):
                    connection.exec_driver_sql(statement, params)
                connection.exec_driver_sql(
                    "INSERT INTO sholit_data_migrations (revision) VALUES (?)", (revision,)
                )
            revision = "0015_product_card_fields"
            already_applied = connection.exec_driver_sql(
                "SELECT 1 FROM sholit_data_migrations WHERE revision = ?", (revision,)
            ).first()
            if not already_applied:
                for statement, params in backfill_statements("sqlite"):
                    connection.exec_driver_sql(statement, params)
                connection.exec_driver_sql(
                    "INSERT INTO sholit_data_migrations (revision) VALUES (?)", (revision,)
                )
            revision = "0014_yeneguday_sholit_domain"
            already_applied = connection.exec_driver_sql(
                "SELECT 1 FROM sholit_data_migrations WHERE revision = ?", (revision,)
            ).first()
            if not already_applied:
                connection.exec_driver_sql(
                    "UPDATE products SET destination_url = 'https://yeneguday.sholit.com' WHERE slug = 'yeneguday'"
                )
                connection.exec_driver_sql(
                    "INSERT INTO sholit_data_migrations (revision) VALUES (?)", (revision,)
                )
            revision = "0018_neutral_card_technologies"
            already_applied = connection.exec_driver_sql(
                "SELECT 1 FROM sholit_data_migrations WHERE revision = ?", (revision,)
            ).first()
            if not already_applied:
                content_defaults.neutralize_legacy_technologies(connection)
                connection.exec_driver_sql(
                    "INSERT INTO sholit_data_migrations (revision) VALUES (?)", (revision,)
                )

            revision = "0018_localized_commerce_concept"
            already_applied = connection.exec_driver_sql(
                "SELECT 1 FROM sholit_data_migrations WHERE revision = ?", (revision,)
            ).first()
            if not already_applied:
                connection.exec_driver_sql(
                    "UPDATE content_entries SET title = ?, summary = ?, body = ?, card_label = ?, technologies = ?, "
                    "image_url = ?, updated_at = ? "
                    "WHERE kind = 'projects' AND slug = ? AND title = ? AND summary = ? AND body = ? AND card_label = ? "
                    "AND json(technologies) = json(?) AND image_url IS NULL",
                    (
                        "Localized Commerce Experience",
                        "A concept for a multilingual storefront that makes regional product, currency, delivery, and checkout choices clear.",
                        content_defaults.CONCEPTS[-1][8],
                        "E-Commerce Concept",
                        content_defaults.json.dumps(content_defaults.CONCEPTS[-1][9]),
                        content_defaults.CONCEPT_IMAGES["smart-commerce-platform"],
                        datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f"),
                        "smart-commerce-platform",
                        "Smart Commerce Platform",
                        "An e-commerce concept for catalog management, payments, and order tracking.",
                        "An e-commerce concept for catalog management, payments, and order tracking.",
                        "E-Commerce",
                        '["Next.js", "Payments", "PostgreSQL"]',
                    ),
                )
                connection.exec_driver_sql(
                    "INSERT INTO sholit_data_migrations (revision) VALUES (?)", (revision,)
                )


            revision = "0019_repair_concept_json"
            already_applied = connection.exec_driver_sql(
                "SELECT 1 FROM sholit_data_migrations WHERE revision = ?", (revision,)
            ).first()
            if not already_applied:
                content_defaults.neutralize_legacy_technologies(connection)
                connection.exec_driver_sql(
                    "UPDATE content_entries SET title = ?, summary = ?, body = ?, card_label = ?, technologies = ?, "
                    "image_url = ?, updated_at = ? "
                    "WHERE kind = 'projects' AND slug = ? AND title = ? AND summary = ? AND body = ? AND card_label = ? "
                    "AND json(technologies) = json(?) AND image_url IS NULL",
                    (
                        "Localized Commerce Experience",
                        "A concept for a multilingual storefront that makes regional product, currency, delivery, and checkout choices clear.",
                        content_defaults.CONCEPTS[-1][8],
                        "E-Commerce Concept",
                        content_defaults.json.dumps(content_defaults.CONCEPTS[-1][9]),
                        content_defaults.CONCEPT_IMAGES["smart-commerce-platform"],
                        datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f"),
                        "smart-commerce-platform",
                        "Smart Commerce Platform",
                        "An e-commerce concept for catalog management, payments, and order tracking.",
                        "An e-commerce concept for catalog management, payments, and order tracking.",
                        "E-Commerce",
                        '["Next.js", "Payments", "PostgreSQL"]',
                    ),
                )
                connection.exec_driver_sql(
                    "INSERT INTO sholit_data_migrations (revision) VALUES (?)", (revision,)
                )

            revision = "0020_project_amharic_cards"
            already_applied = connection.exec_driver_sql(
                "SELECT 1 FROM sholit_data_migrations WHERE revision = ?", (revision,)
            ).first()
            if not already_applied:
                for statement, params in content_defaults.localized_concept_statements("sqlite"):
                    connection.exec_driver_sql(statement, params)
                connection.exec_driver_sql(
                    "INSERT INTO sholit_data_migrations (revision) VALUES (?)", (revision,)
                )

def verify_storage() -> None:
    try:
        with Session(engine) as session:
            for table in Base.metadata.sorted_tables:
                session.execute(select(*table.primary_key.columns).limit(0))
    except SQLAlchemyError:
        raise HTTPException(503, "Submission storage is currently unavailable.") from None
