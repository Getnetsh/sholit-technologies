import base64
from datetime import datetime, timedelta

import pytest
from fastapi import BackgroundTasks, HTTPException, Response
from sqlalchemy import create_engine

from app import careers, content, inquiries, notifications
from app.assistant import Question, chat


def test_job_publication_controls_applications_and_preserves_received_resumes(monkeypatch):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)
    inquiries.initialize_local_database()
    entry = content.EntryInput(
        title="Engineer", summary="Build software", body="Role description",
        job_location="Addis Ababa", job_location_am="አዲስ አበባ",
        employment_type="full_time", workplace_type="hybrid",
    )
    content.save_entry("careers", "engineer", entry)
    assert content.public_entries("careers").items == []
    pdf = b"%PDF-1.4\n%%EOF"
    data = careers.Application(
        name="Example User", email="example@example.com", cover_letter="A sample cover letter.",
        cv=base64.b64encode(pdf).decode(), consent=True,
    )
    tasks = BackgroundTasks()
    with pytest.raises(HTTPException) as draft_job:
        careers.apply("engineer", data, tasks)
    assert not tasks.tasks
    assert draft_job.value.status_code == 404

    content.save_entry("careers", "engineer", entry.model_copy(update={"published": True}))
    assert content.public_entries("careers", q="build").items[0].slug == "engineer"
    assert content.public_entries("careers", q="Addis").items[0].job_location == "Addis Ababa"
    assert content.public_entries("careers", q="አዲስ").items[0].job_location_am == "አዲስ አበባ"
    assert content.public_entry("careers", "engineer").employment_type == "full_time"
    assert content.public_entry("careers", "engineer").workplace_type == "hybrid"
    assert content.public_entries("careers", q="%").items == []
    receipt = careers.apply("engineer", data, tasks)
    assert [(task.func, task.args) for task in tasks.tasks] == [
        (notifications.notify_application_staff, (receipt.reference,)),
        (notifications.confirm_application, (receipt.reference, data.email, "Engineer")),
    ]
    listed_application = careers.list_applications(Response()).items[0]
    assert listed_application.id == receipt.reference
    assert listed_application.reply_count == 0
    assert listed_application.latest_reply_at is None
    content.delete_entry("careers", "engineer")
    assert content.public_entries("careers").items == []
    assert careers.download_resume(receipt.reference).body == pdf
    engine.dispose()


def test_expired_jobs_are_hidden_and_cannot_receive_applications(monkeypatch):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)
    inquiries.initialize_local_database()
    today = datetime.now(content.ADDIS_ABABA).date()
    job = content.EntryInput(
        title="Engineer", summary="Build software", body="Role description",
        published=True, expires_on=today - timedelta(days=1),
    )
    content.save_entry("careers", "engineer", job)
    application = careers.Application(
        name="Example User", email="example@example.com", cover_letter="A sample cover letter.",
        cv=base64.b64encode(b"%PDF-1.4\n%%EOF").decode(), consent=True,
    )

    assert content.public_entries("careers").items == []
    with pytest.raises(HTTPException) as hidden_job:
        content.public_entry("careers", "engineer")
    assert hidden_job.value.status_code == 404
    with pytest.raises(HTTPException) as closed_job:
        careers.apply("engineer", application, BackgroundTasks())
    assert closed_job.value.status_code == 404

    content.save_entry("careers", "engineer", job.model_copy(update={"expires_on": today}))
    assert content.public_entries("careers").items[0].slug == "engineer"
    assert content.public_entry("careers", "engineer").expires_on == today
    assert careers.apply("engineer", application, BackgroundTasks()).reference
    engine.dispose()


def test_assistant_uses_public_facts_without_provider_configuration(monkeypatch):
    monkeypatch.delenv("AI_API_KEY", raising=False)
    english = chat(Question(message="What software can we build?"))
    amharic = chat(Question(message="ስለ ፕሮጀክት መረጃ", language="am"))
    unknown = chat(Question(message="Where is your office?"))
    assert "/services/custom-software" in english.links
    assert "/request-a-project" in amharic.links
    assert unknown.links == ["/contact"]


def test_concept_projects_are_seeded_once_and_editable_like_any_project(monkeypatch):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)
    inquiries.initialize_local_database()
    projects = content.public_entries("projects", page_size=100).items
    assert [item.slug for item in projects][:2] == ["timetable-generator", "addisgo-platform"]
    timetable = projects[0]
    assert timetable.section == "concept" and timetable.icon == "calendar" and timetable.card_color == "ocean"
    assert timetable.categories == ["web", "enterprise"] and timetable.link_url == "/services/custom-software"
    assert timetable.title_am == "የጊዜ ሰሌዳ አዘጋጅ"
    assert timetable.summary_am and timetable.card_label_am == "ትምህርት"
    assert timetable.link_label_am == "ተዛማጅ አገልግሎትን ያስሱ"

    edited = content.EntryInput(**{**timetable.model_dump(exclude={"slug", "kind", "updated_at"}),
                                   "title": "Campus Scheduler", "icon": "clock", "card_background": "#224466",
                                   "image_url": "/media/0b6f2f8e-3c1a-4c1e-9a55-0d0d0d0d0d0d", "sort_order": 1})
    content.save_entry("projects", "timetable-generator", edited)
    case_study = content.EntryInput(title="Live case", summary="Delivered", body="Story", published=True, section="case_study", sort_order=0)
    content.save_entry("projects", "live-case", case_study)
    ordered = [item.slug for item in content.public_entries("projects", page_size=100).items]
    assert ordered[:2] == ["live-case", "timetable-generator"]
    assert content.public_entry("projects", "timetable-generator").title == "Campus Scheduler"

    content.delete_entry("projects", "addisgo-platform")
    inquiries.initialize_local_database()  # A restart must not bring deleted concepts back.
    assert "addisgo-platform" not in [item.slug for item in content.public_entries("projects", page_size=100).items]

    for bad in ({"icon": "skull"}, {"card_color": "neon"}, {"categories": ["games"]}, {"link_url": "javascript:alert(1)"},
                {"image_url": "/../secret"}, {"card_background": "blue"}, {"section": "other"}):
        with pytest.raises(ValueError):
            content.EntryInput(title="x", summary="x", body="x", **bad)
    engine.dispose()


def test_concept_card_translations_backfill_without_overwriting_admin_edits(monkeypatch):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)
    inquiries.initialize_local_database()

    with engine.begin() as connection:
        connection.exec_driver_sql(
            "UPDATE content_entries SET title_am = NULL, summary_am = NULL, card_label_am = NULL, link_label_am = NULL "
            "WHERE kind = 'projects' AND section = 'concept'"
        )
        connection.exec_driver_sql(
            "UPDATE content_entries SET title_am = ? WHERE kind = 'projects' AND slug = ?",
            ("የተስተካከለ ርዕስ", "timetable-generator"),
        )
        connection.exec_driver_sql(
            "DELETE FROM sholit_data_migrations WHERE revision = ?",
            ("0020_project_amharic_cards",),
        )

    inquiries.initialize_local_database()
    timetable = content.public_entry("projects", "timetable-generator")
    addisgo = content.public_entry("projects", "addisgo-platform")
    assert timetable.title_am == "የተስተካከለ ርዕስ"
    assert timetable.summary_am and timetable.card_label_am and timetable.link_label_am
    assert addisgo.title_am == "አዲስጎ መድረክ"
    assert addisgo.summary_am and addisgo.card_label_am and addisgo.link_label_am
    engine.dispose()


def test_commerce_concept_is_richer_and_default_update_preserves_admin_edits(monkeypatch):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)
    inquiries.initialize_local_database()

    concept = content.public_entry("projects", "smart-commerce-platform")
    assert concept.title == "Localized Commerce Experience"
    assert concept.section == "concept"
    assert concept.image_url == "/images/localized-commerce-concept.svg"
    assert "not a commissioned client delivery" in concept.body
    assert "NOT RESULTS" in concept.body

    with engine.begin() as connection:
        connection.exec_driver_sql(
            "UPDATE content_entries SET title = ?, summary = ?, body = ?, card_label = ?, technologies = ?, image_url = NULL "
            "WHERE kind = 'projects' AND slug = ?",
            (
                "Smart Commerce Platform",
                "An e-commerce concept for catalog management, payments, and order tracking.",
                "An e-commerce concept for catalog management, payments, and order tracking.",
                "E-Commerce",
                '["Next.js", "Payments", "PostgreSQL"]',
                "smart-commerce-platform",
            ),
        )
        connection.exec_driver_sql(
            "DELETE FROM sholit_data_migrations WHERE revision = ?",
            ("0018_localized_commerce_concept",),
        )
    inquiries.initialize_local_database()
    migrated = content.public_entry("projects", "smart-commerce-platform")
    assert migrated.title == "Localized Commerce Experience"
    assert migrated.technologies == ["Next.js", "FastAPI", "PostgreSQL", "Regional payments API"]

    with engine.begin() as connection:
        connection.exec_driver_sql(
            "UPDATE content_entries SET summary = ? WHERE kind = 'projects' AND slug = ?",
            ("Admin-approved project summary.", "smart-commerce-platform"),
        )
        connection.exec_driver_sql(
            "DELETE FROM sholit_data_migrations WHERE revision = ?",
            ("0018_localized_commerce_concept",),
        )
    inquiries.initialize_local_database()
    assert content.public_entry("projects", "smart-commerce-platform").summary == "Admin-approved project summary."
    engine.dispose()


@pytest.mark.parametrize("outcome, delivered", [("accepted", True), ("declined", False)])
def test_application_decision_is_saved_once_and_reports_mail_delivery(monkeypatch, outcome, delivered):
    from datetime import datetime, timezone
    from uuid import uuid4

    from sqlalchemy.orm import Session

    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)
    inquiries.initialize_local_database()
    reference = uuid4()
    with Session(engine) as session, session.begin():
        session.add(inquiries.Submission(
            id=reference, kind="application",
            details={"email": "candidate@example.com", "job_title": "Engineer"},
            created_at=datetime.now(timezone.utc),
        ))

    sent = []

    def send(ref, email, title, decision):
        with Session(engine) as session:
            assert session.get(inquiries.Submission, ref).details["decision"] == decision
        sent.append((ref, email, title, decision))
        return delivered

    monkeypatch.setattr(careers.email_service, "configured", lambda: False)
    monkeypatch.setattr(notifications, "send_application_decision", send)
    decision = careers.ApplicationDecision(outcome=outcome)
    with pytest.raises(HTTPException) as unavailable:
        careers.decide_application(reference, decision)
    assert unavailable.value.status_code == 503
    assert unavailable.value.detail["code"] == "email_not_configured"
    assert sent == []
    monkeypatch.setattr(careers.email_service, "configured", lambda: True)

    assert careers.decide_application(reference, decision) == {"email_sent": delivered}
    with pytest.raises(HTTPException) as duplicate:
        careers.decide_application(reference, decision)
    assert duplicate.value.status_code == 409
    assert sent == [(reference, "candidate@example.com", "Engineer", outcome)]
    engine.dispose()
