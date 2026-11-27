import base64

import pytest
from fastapi import HTTPException, Response
from sqlalchemy import create_engine

from app import careers, content, inquiries
from app.assistant import Question, chat


def test_job_publication_controls_applications_and_preserves_received_resumes(monkeypatch):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(inquiries, "engine", engine)
    inquiries.initialize_local_database()
    entry = content.EntryInput(title="Engineer", summary="Build software", body="Role description")
    content.save_entry("careers", "engineer", entry)
    assert content.public_entries("careers").items == []
    pdf = b"%PDF-1.4\n%%EOF"
    data = careers.Application(
        name="Example User", email="example@example.com", cover_letter="A sample cover letter.",
        cv=base64.b64encode(pdf).decode(), consent=True,
    )
    with pytest.raises(HTTPException) as draft_job:
        careers.apply("engineer", data)
    assert draft_job.value.status_code == 404

    content.save_entry("careers", "engineer", entry.model_copy(update={"published": True}))
    assert content.public_entries("careers", q="build").items[0].slug == "engineer"
    assert content.public_entries("careers", q="%").items == []
    receipt = careers.apply("engineer", data)
    assert careers.list_applications(Response()).items[0].id == receipt.reference
    content.delete_entry("careers", "engineer")
    assert content.public_entries("careers").items == []
    assert careers.download_resume(receipt.reference).body == pdf
    engine.dispose()


def test_assistant_uses_public_facts_without_provider_configuration(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    english = chat(Question(message="What software can we build?"))
    amharic = chat(Question(message="ስለ ፕሮጀክት መረጃ", language="am"))
    unknown = chat(Question(message="Where is your office?"))
    assert "/services/custom-software" in english.links
    assert "/request-a-project" in amharic.links
    assert unknown.links == ["/contact"]
