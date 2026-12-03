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
        assert all(item["destination_url"] is None for item in products)
        assert all(item["external_enabled"] is False and item["landing_page_available"] is False for item in products)
        assert client.get("/api/v1/products/afalig").json()["destination_url"] is None
    engine.dispose()


def test_unverified_product_launch_details_are_hidden_from_public_but_kept_for_admin(monkeypatch):
    engine = configure_product_test(monkeypatch)
    with TestClient(app) as client:
        headers = {"Authorization": "Bearer admin"}
        configured = client.put(
            "/api/v1/admin/products/dagu",
            headers=headers,
            json=product_payload(
                name="Dagu",
                sholit_domain="dagu.sholit.com",
                verified=False,
                landing_page_available=True,
                external_enabled=True,
            ),
        )
        assert configured.status_code == 200
        assert configured.json()["destination_url"] == "https://afalig.com"
        assert configured.json()["external_enabled"] is True
        assert configured.json()["landing_page_available"] is True

        public = client.get("/api/v1/products/dagu").json()
        assert public["verified"] is False
        assert public["destination_url"] is None
        assert public["external_enabled"] is False
        assert public["landing_page_available"] is False

        admin_product = next(
            item for item in client.get("/api/v1/admin/products", headers=headers).json()["items"]
            if item["slug"] == "dagu"
        )
        assert admin_product["destination_url"] == "https://afalig.com"
        assert admin_product["external_enabled"] is True
        assert admin_product["landing_page_available"] is True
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
        public = client.get("/api/v1/products/afalig").json()
        assert public["availability"] == "active"
        assert public["destination_url"] == "https://afalig.com"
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
        assert seeded["destination_url"] is None
        assert seeded["external_enabled"] is False
        headers = {"Authorization": "Bearer super_admin"}
        payload = dict(sholit_domain="yeneguday.sholit.com", name="Yeneguday", verified=False)
        other_host = client.put("/api/v1/admin/products/yeneguday", headers=headers,
                                json=product_payload(**payload, destination_url="https://yeneguday.com"))
        assert other_host.status_code == 200
        assert client.get("/api/v1/products/yeneguday").json()["destination_url"] is None
        with_password = client.put("/api/v1/admin/products/yeneguday", headers=headers,
                                   json=product_payload(**payload, destination_url="https://user:pw@yeneguday.sholit.com"))
        assert with_password.status_code == 422
        saved = client.put("/api/v1/admin/products/yeneguday", headers=headers,
                           json=product_payload(**payload, destination_url="https://yeneguday.sholit.com", external_enabled=True))
        assert saved.status_code == 200
        assert saved.json()["external_enabled"] is True
    engine.dispose()


def test_seeded_cards_carry_the_site_content_and_admin_edits_stick(monkeypatch):
    engine = configure_product_test(monkeypatch)
    with TestClient(app) as client:
        dagu = client.get("/api/v1/products/dagu").json()
        assert dagu["description"].startswith("Private messaging")
        assert dagu["logo_url"] == "/products/dagu.png"
        assert dagu["cta_label"] == "Get started free"
        assert dagu["benefits_am"]
        headers = {"Authorization": "Bearer admin"}
        payload = product_payload(
            name="Dagu", sholit_domain="dagu.sholit.com", destination_url="https://dagu.sholit.com", verified=False,
            description="New card text", description_am="አዲስ መግለጫ", category_am="መልዕክት", tagline_am="አዲስ",
            benefits_am=["አንድ", "ሁለት"], cta_label="Try Dagu", cta_label_am="ይሞክሩ", card_background="#12ab34",
            logo_url="/media/0b6f2f8e-3c1a-4c1e-9a55-0d0d0d0d0d0d", image_url="https://cdn.example.com/dagu.png",
        )
        saved = client.put("/api/v1/admin/products/dagu", headers=headers, json=payload)
        assert saved.status_code == 200, saved.text
        stored = client.get("/api/v1/products/dagu").json()
        assert stored["description"] == "New card text"
        assert stored["card_background"] == "#12ab34"
        assert stored["benefits_am"] == ["አንድ", "ሁለት"]
        assert stored["cta_label_am"] == "ይሞክሩ"
        bad_colour = client.put("/api/v1/admin/products/dagu", headers=headers, json={**payload, "card_background": "red"})
        assert bad_colour.status_code == 422
        bad_path = client.put("/api/v1/admin/products/dagu", headers=headers, json={**payload, "logo_url": "/../etc/passwd"})
        assert bad_path.status_code == 422
    engine.dispose()


def test_admin_can_edit_a_verified_product_without_changing_verification(monkeypatch):
    engine = configure_product_test(monkeypatch)
    with TestClient(app) as client:
        assert client.put("/api/v1/admin/products/afalig", headers={"Authorization": "Bearer super_admin"}, json=product_payload()).status_code == 200
        admin_headers = {"Authorization": "Bearer admin"}
        edited = client.put("/api/v1/admin/products/afalig", headers=admin_headers, json=product_payload(tagline="Edited by an admin"))
        assert edited.status_code == 200
        unverify = client.put("/api/v1/admin/products/afalig", headers=admin_headers, json=product_payload(verified=False))
        assert unverify.status_code == 403
    engine.dispose()


def test_image_upload_and_public_download(monkeypatch):
    engine = configure_product_test(monkeypatch)
    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    with TestClient(app) as client:
        headers = {"Authorization": "Bearer admin", "Content-Type": "image/png"}
        uploaded = client.post("/api/v1/admin/media", headers=headers, content=png)
        assert uploaded.status_code == 201, uploaded.text
        url = uploaded.json()["url"]
        assert url.startswith("/media/")
        served = client.get(f"/api/v1{url}")
        assert served.status_code == 200
        assert served.headers["content-type"] == "image/png"
        assert served.content == png
        svg = client.post("/api/v1/admin/media", headers={**headers, "Content-Type": "image/svg+xml"}, content=b"<svg onload=alert(1)>")
        assert svg.status_code == 415
        assert client.post("/api/v1/admin/media", headers={"Content-Type": "image/png"}, content=png).status_code == 401
        assert client.post("/api/v1/admin/media", headers={**headers, "Authorization": "Bearer viewer"}, content=png).status_code == 403
    engine.dispose()
