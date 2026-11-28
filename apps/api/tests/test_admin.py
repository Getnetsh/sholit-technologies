import httpx
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool

from app import admin, inquiries
from app.main import app


def test_inquiry_access_depends_on_verified_app_metadata(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    monkeypatch.setattr(inquiries, "engine", engine)
    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.com")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")

    def get_user(url, *, headers, timeout):
        assert url == "https://auth.example.com/auth/v1/user"
        assert headers["apikey"] == "test-key"
        token = headers["Authorization"].removeprefix("Bearer ")
        request = httpx.Request("GET", url)
        if token == "expired":
            return httpx.Response(401, request=request)
        return httpx.Response(
            200,
            json={"id": "12345678-1234-4234-8234-123456789abc", "app_metadata": {"sholit_role": token}, "user_metadata": {"sholit_role": "admin"}},
            request=request,
        )

    monkeypatch.setattr(admin.httpx, "get", get_user)
    path = "/api/v1/admin/inquiries"
    with TestClient(app) as client:
        assert client.get(path).status_code == 401
        assert client.get(path, headers={"Authorization": "Bearer expired"}).status_code == 401
        assert client.get(path, headers={"Authorization": "Bearer hr_manager"}).status_code == 403
        result = client.get(path, headers={"Authorization": "Bearer support_manager"})
        assert result.status_code == 200
        assert result.json() == {"items": [], "has_next_page": False}
        assert result.headers["cache-control"] == "no-store"
    engine.dispose()
