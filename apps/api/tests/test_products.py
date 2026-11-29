import httpx
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool

from app import admin, inquiries
from app.main import app


def configure_product_test(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    monkeypatch.setattr(inquiries, "engine", engine)
    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.com")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")

    def get_user(url, *, headers, timeout):
        request = httpx.Request("GET", url)
        if url != "https://auth.example.com/auth/v1/user":
            raise AssertionError("Unexpected identity provider URL")
        role = headers["Authorization"].removeprefix("Bearer ")
        return httpx.Response(200, json={"id": "12345678-1234-4234-8234-123456789abc", "app_metadata": {"sholit_role": role}}, request=request)

    monkeypatch.setattr(admin.httpx, "get", get_user)
    return engine


def product_payload(**overrides):
    data = {
        "name": "Afalig",
        "sholit_domain": "afalig.sholit.com",
        "destination_url": "https://afalig.com",
        "category": "Education",
        "tagline": "Learn with Afalig",
        "description": "A confirmed description from the product owner.",
        "audience": "Learners",
        "benefits": ["Learn at your own pace"],
        "logo_url": None,
        "logo_alt": None,
        "image_url": None,
        "image_alt": None,
        "availability": "active",
        "verified": True,
        "published": True,
        "sort_order": 6,
    }
    data.update(overrides)
    return data


def test_registry_seeds_all_srs_products_without_enabling_launches(monkeypatch):
    engine = configure_product_test(monkeypatch)
    with TestClient(app) as client:
        response = client.get("/api/v1/products")
        assert response.status_code == 200
        products = response.json()["items"]
        assert [item["slug"] for item in products] == [
            "dagu", "yeneta", "yeneguday", "melaex", "zmove", "zflow", "afalig", "sholgo",
        ]
        assert all(item["verified"] is False for item in products)
        assert client.get("/api/v1/products/afalig").json()["destination_url"] == "https://afalig.com"
    engine.dispose()


def test_product_verification_and_destinations_are_server_enforced(monkeypatch):
    engine = configure_product_test(monkeypatch)
    with TestClient(app) as client:
        admin_headers = {"Authorization": "Bearer admin"}
        assert client.put("/api/v1/admin/products/afalig", headers=admin_headers, json=product_payload()).status_code == 403
        headers = {"Authorization": "Bearer super_admin"}
        bad_url = client.put("/api/v1/admin/products/afalig", headers=headers, json=product_payload(destination_url="http://afalig.com"))
        assert bad_url.status_code == 422
        saved = client.put("/api/v1/admin/products/afalig", headers=headers, json=product_payload())
        assert saved.status_code == 200
        assert saved.json()["verified"] is True
        assert client.get("/api/v1/products/afalig").json()["availability"] == "active"
    engine.dispose()


def test_product_deletion_persists_and_unprivileged_roles_are_denied(monkeypatch):
    engine = configure_product_test(monkeypatch)
    with TestClient(app) as client:
        assert client.get("/api/v1/admin/products", headers={"Authorization": "Bearer content_editor"}).status_code == 403
        headers = {"Authorization": "Bearer super_admin"}
        assert client.delete("/api/v1/admin/products/dagu", headers=headers).status_code == 204
        inquiries.initialize_local_database()
        assert client.get("/api/v1/products/dagu").status_code == 404
    engine.dispose()


def test_admin_controls_yeneguday_address_and_link(monkeypatch):
    engine = configure_product_test(monkeypatch)
    with TestClient(app) as client:
        seeded = client.get("/api/v1/products/yeneguday").json()
        assert seeded["destination_url"] == "https://yeneguday.sholit.com"
        assert seeded["external_enabled"] is False
        headers = {"Authorization": "Bearer super_admin"}
        payload = dict(sholit_domain="yeneguday.sholit.com", name="Yeneguday", verified=False)
        other_host = client.put("/api/v1/admin/products/yeneguday", headers=headers,
                                json=product_payload(**payload, destination_url="https://yeneguday.com"))
        assert other_host.status_code == 200
        assert client.get("/api/v1/products/yeneguday").json()["destination_url"] == "https://yeneguday.com"
        with_password = client.put("/api/v1/admin/products/yeneguday", headers=headers,
                                   json=product_payload(**payload, destination_url="https://user:pw@yeneguday.sholit.com"))
        assert with_password.status_code == 422
        saved = client.put("/api/v1/admin/products/yeneguday", headers=headers,
                           json=product_payload(**payload, destination_url="https://yeneguday.sholit.com", external_enabled=True))
        assert saved.status_code == 200
        assert saved.json()["external_enabled"] is True
    engine.dispose()
