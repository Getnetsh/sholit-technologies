from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import inquiries
from app.main import app


def test_inquiries_are_saved_only_with_consent(monkeypatch):
    database = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    monkeypatch.setattr(inquiries, "engine", database)
    common = {"name": "Example User", "email": "contact@example.com", "consent": True}
    contact = {**common, "subject": "Consultation", "message": "I would like to discuss a project."}
    project = {**common, "project_type": "Website", "requirements": "Build a public service catalog."}

    with TestClient(app) as client:
        assert client.get("/ready").json() == {"status": "ready"}
        rejected = client.post("/api/v1/contact", json={**contact, "consent": False})
        invalid_email = client.post("/api/v1/contact", json={**contact, "email": "invalid"})
        contact_response = client.post("/api/v1/contact", json=contact)
        project_response = client.post("/api/v1/project-inquiries", json=project)

    assert rejected.status_code == 422
    assert invalid_email.status_code == 422
    assert contact_response.status_code == 201
    assert project_response.status_code == 201
    with Session(database) as session:
        saved = {submission.kind: submission for submission in session.scalars(select(inquiries.Submission))}
        assert set(saved) == {"contact", "project"}
        assert str(saved["contact"].id) == contact_response.json()["reference"]
        assert str(saved["project"].id) == project_response.json()["reference"]
    database.dispose()
