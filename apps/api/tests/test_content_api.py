import httpx
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool

from app import admin, inquiries
from app.main import app


def test_admin_project_publishing_is_visible_through_public_api(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    monkeypatch.setattr(inquiries, "engine", engine)
    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.com")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")

    def get_user(url, *, headers, timeout):
        request = httpx.Request("GET", url)
        return httpx.Response(
            200,
            json={"id": "12345678-1234-4234-8234-123456789abc", "app_metadata": {"sholit_role": "content_editor"}},
            request=request,
        )

    monkeypatch.setattr(admin.httpx, "get", get_user)
    headers = {"Authorization": "Bearer editor"}
    path = "/api/v1/admin/content/projects/api-publishing-check"
    payload = {
        "title": "API publishing check",
        "summary": "Visible after publication",
        "body": "Project details",
        "published": False,
        "section": "case_study",
        "categories": ["web"],
    }

    try:
        with TestClient(app) as client:
            saved = client.put(path, headers=headers, json=payload)
            assert saved.status_code == 200, saved.text
            assert client.get("/api/v1/content/projects/api-publishing-check").status_code == 404

            payload["published"] = True
            published = client.put(path, headers=headers, json=payload)
            assert published.status_code == 200, published.text

            public_entry = client.get("/api/v1/content/projects/api-publishing-check")
            assert public_entry.status_code == 200, public_entry.text
            assert public_entry.json()["title"] == payload["title"]
            public_listing = client.get("/api/v1/content/projects")
            assert "api-publishing-check" in [item["slug"] for item in public_listing.json()["items"]]

            deleted = client.delete(path, headers=headers)
            assert deleted.status_code == 204
            assert client.get("/api/v1/content/projects/api-publishing-check").status_code == 404
    finally:
        engine.dispose()
