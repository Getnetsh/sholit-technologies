"""Regression and feature tests for Careers resume uploads, parsing, matching, and AI endpoint settings."""

import base64
import io
import zipfile
import zlib
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool

from app import admin, applicant_matching, content, inquiries
from app.main import app


def make_pdf(text: str, *, compressed: bool = True, trailing_bytes: bytes = b"") -> bytes:
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode()
    if compressed:
        body = zlib.compress(stream)
        header = b"<< /Length " + str(len(body)).encode() + b" /Filter /FlateDecode >>\nstream\n"
    else:
        body = stream
        header = b"<< /Length " + str(len(body)).encode() + b" >>\nstream\n"
    return (
        b"%PDF-1.4\n1 0 obj\n"
        + header
        + body
        + b"\nendstream\nendobj\n%%EOF\n"
        + trailing_bytes
    )


def make_docx(paragraphs: list[str]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Override PartName="/word/document.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
            "</Types>",
        )
        body_xml = "".join(
            f"<w:p><w:r><w:t>{p}</w:t></w:r></w:p>" for p in paragraphs
        )
        zf.writestr(
            "word/document.xml",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            f"<w:body>{body_xml}</w:body></w:document>",
        )
    return buf.getvalue()


def make_doc(text: str) -> bytes:
    # Minimal valid OLE2 header (>= 512 bytes) containing UTF-16LE body text.
    ole_header = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1" + b"\x00" * 504
    return ole_header + text.encode("utf-16-le") + b"\x00" * 64


@pytest.fixture
def careers_env(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    monkeypatch.setattr(inquiries, "engine", engine)
    inquiries.initialize_local_database()

    monkeypatch.setenv("SUPABASE_URL", "https://auth.example.test")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")
    monkeypatch.delenv("CLAMAV_HOST", raising=False)

    identity = str(uuid4())

    def fake_auth(url, *, headers, timeout):
        role = headers["Authorization"].removeprefix("Bearer ")
        return httpx.Response(
            200,
            json={"id": identity, "app_metadata": {"sholit_role": role}},
            request=httpx.Request("GET", url),
        )

    monkeypatch.setattr(admin.httpx, "get", fake_auth)

    content.save_entry(
        "careers",
        "backend-python-engineer",
        content.EntryInput(
            title="Senior Python Backend Engineer",
            summary="Design scalable FastAPI APIs and PostgreSQL systems.",
            body=(
                "## Responsibilities\n"
                "- Build production APIs with Python, FastAPI, and PostgreSQL.\n"
                "- Containerize microservices with Docker and Linux.\n\n"
                "## Requirements\n"
                "- 4+ years experience in Python backend engineering.\n"
                "- Strong PostgreSQL, SQLAlchemy, FastAPI, Docker, and REST API skills.\n"
                "- Experience with automated testing using pytest and CI/CD pipelines.\n"
                "- Bachelor degree in Computer Science or Software Engineering.\n"
            ),
            published=True,
            job_location="Addis Ababa",
            employment_type="full_time",
            workplace_type="hybrid",
        ),
    )

    try:
        with TestClient(app) as client:
            yield client
    finally:
        engine.dispose()


def test_apply_accepts_pdf_docx_doc_and_rejects_unsupported_files(careers_env, monkeypatch):
    client = careers_env
    # Even if RESUME_SCAN_REQUIRED=true with no CLAMAV_HOST, uploads must succeed cleanly.
    monkeypatch.setenv("RESUME_SCAN_REQUIRED", "true")

    pdf_bytes = make_pdf("Python FastAPI PostgreSQL Docker pytest 5 years experience", trailing_bytes=b"\x00\x00")
    docx_bytes = make_docx(["Senior Python Engineer", "Built FastAPI services with PostgreSQL and Docker."])
    doc_bytes = make_doc("Software Developer experienced with Python and REST APIs")

    for filename, payload_bytes, expected_ct in [
        ("candidate-cv.pdf", pdf_bytes, "application/pdf"),
        (
            "candidate-resume.docx",
            docx_bytes,
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ),
        ("legacy-resume.doc", doc_bytes, "application/msword"),
    ]:
        resp = client.post(
            "/api/v1/careers/backend-python-engineer/apply",
            json={
                "name": f"Applicant {filename}",
                "email": "candidate@example.com",
                "cover_letter": "I have extensive backend experience building Python APIs.",
                "consent": True,
                "cv": base64.b64encode(payload_bytes).decode(),
                "cv_filename": filename,
            },
        )
        assert resp.status_code == 201, resp.text
        ref = resp.json()["reference"]

        download = client.get(
            f"/api/v1/admin/applications/{ref}/cv",
            headers={"Authorization": "Bearer hr_manager"},
        )
        assert download.status_code == 200
        assert download.content == payload_bytes
        assert expected_ct in download.headers["content-type"]
        assert filename in download.headers["content-disposition"]

        inline = client.get(
            f"/api/v1/admin/applications/{ref}/cv?inline=true",
            headers={"Authorization": "Bearer hr_manager"},
        )
        assert inline.status_code == 200
        if expected_ct == "application/pdf":
            assert inline.headers["content-disposition"].startswith("inline;")
        else:
            assert inline.headers["content-disposition"].startswith("attachment;")

    # Reject PNG, TXT, spoofed .pdf with PNG bytes, and mismatched extension.
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 100
    for bad_name, bad_bytes in [
        ("photo.png", png_bytes),
        ("notes.txt", b"Plain text resume content"),
        ("fake.pdf", png_bytes),
        ("wrong.pdf", docx_bytes),
    ]:
        bad_resp = client.post(
            "/api/v1/careers/backend-python-engineer/apply",
            json={
                "name": "Invalid Upload",
                "email": "invalid@example.com",
                "cover_letter": "Applying with an unsupported file format.",
                "consent": True,
                "cv": base64.b64encode(bad_bytes).decode(),
                "cv_filename": bad_name,
            },
        )
        assert bad_resp.status_code == 422
        assert "PDF" in bad_resp.json()["detail"] or "Word" in bad_resp.json()["detail"]


def test_local_matching_ranks_applicants_by_relevance_and_exposes_detail(careers_env):
    client = careers_env

    strong_docx = make_docx([
        "Abebe Bekele - Senior Python Backend Engineer",
        "BSc in Computer Science, 2019 - Present (6 years experience)",
        "Skills: Python, FastAPI, PostgreSQL, SQLAlchemy, Docker, Linux, pytest, REST API, CI/CD pipelines, microservices.",
    ])
    moderate_pdf = make_pdf(
        "Full Stack Developer with 2 years experience in Python, JavaScript, React, and REST APIs."
    )
    low_doc = make_doc("Graphic Designer skilled in Photoshop, Illustrator, branding, and print typography.")

    submitted: dict[str, str] = {}
    for label, filename, raw, cover in [
        (
            "low",
            "designer.doc",
            low_doc,
            "I love visual branding, typography, and print layout campaigns.",
        ),
        (
            "moderate",
            "mid-dev.pdf",
            moderate_pdf,
            "I build web apps with React and some Python REST endpoints.",
        ),
        (
            "strong",
            "senior-backend.docx",
            strong_docx,
            "I have 6 years of Python, FastAPI, PostgreSQL, SQLAlchemy, Docker, and pytest backend experience.",
        ),
    ]:
        res = client.post(
            "/api/v1/careers/backend-python-engineer/apply",
            json={
                "name": f"Candidate {label}",
                "email": f"{label}@example.com",
                "cover_letter": cover,
                "consent": True,
                "cv": base64.b64encode(raw).decode(),
                "cv_filename": filename,
            },
        )
        assert res.status_code == 201
        submitted[label] = res.json()["reference"]

    listed = client.get(
        "/api/v1/admin/applications",
        headers={"Authorization": "Bearer hr_manager"},
    )
    assert listed.status_code == 200
    payload = listed.json()
    assert payload["total"] == 3
    assert payload["pending_count"] == 3
    assert payload["jobs"] == [
        {"slug": "backend-python-engineer", "title": "Senior Python Backend Engineer", "count": 3}
    ]
    ranked_names = [item["details"]["name"] for item in payload["items"]]
    assert ranked_names == ["Candidate strong", "Candidate moderate", "Candidate low"]
    scores = [item["match"]["score"] for item in payload["items"]]
    assert scores[0] > scores[1] > scores[2]
    assert payload["items"][0]["match"]["source"] == "local_fallback"
    assert payload["items"][0]["match"]["matched_keywords"]

    detail = client.get(
        f"/api/v1/admin/applications/{submitted['strong']}",
        headers={"Authorization": "Bearer hr_manager"},
    )
    assert detail.status_code == 200
    detail_json = detail.json()
    assert "FastAPI" in detail_json["resume_text"]
    assert detail_json["job"]["slug"] == "backend-python-engineer"
    assert detail_json["resume"]["filename"] == "senior-backend.docx"
    assert detail_json["resume"]["extension"] == "DOCX"


def test_ai_endpoint_settings_and_external_ai_scoring_with_fallback(careers_env, monkeypatch):
    client = careers_env

    # HR manager cannot configure AI settings; admin can.
    denied = client.get(
        "/api/v1/admin/settings/ai-endpoints",
        headers={"Authorization": "Bearer hr_manager"},
    )
    assert denied.status_code == 403

    # Reject non-HTTPS or localhost/metadata URLs.
    for bad_url in [
        "http://api.example.com/v1/score",
        "https://localhost/v1/score",
        "https://169.254.169.254/latest/meta-data",
        "https://user:pass@api.example.com/v1/score",
    ]:
        invalid = client.post(
            "/api/v1/admin/settings/ai-endpoints",
            headers={"Authorization": "Bearer admin"},
            json={"name": "Invalid", "endpoint_url": bad_url},
        )
        assert invalid.status_code == 422

    # Create a valid external AI endpoint; raw API key must never be returned.
    created = client.post(
        "/api/v1/admin/settings/ai-endpoints",
        headers={"Authorization": "Bearer admin"},
        json={
            "name": "External Resume Scorer",
            "endpoint_url": "https://ai.example.test/v1/chat/completions",
            "provider_type": "chat_completions",
            "model_name": "example-model",
            "api_key": "sk-secret-key-9876",
            "purpose": "applicant_matching",
            "enabled": True,
            "is_default": True,
            "timeout_seconds": 12,
        },
    )
    assert created.status_code == 201, created.text
    ep = created.json()
    assert ep["has_api_key"] is True
    assert ep["api_key_hint"] == "••••9876"
    assert "sk-secret-key-9876" not in created.text
    assert ep["is_default"] is True

    # Submit an application.
    app_resp = client.post(
        "/api/v1/careers/backend-python-engineer/apply",
        json={
            "name": "Sara Tesfaye",
            "email": "sara@example.com",
            "cover_letter": "Backend developer experienced with Python, FastAPI, and PostgreSQL.",
            "consent": True,
            "cv": base64.b64encode(make_pdf("Python FastAPI PostgreSQL Docker engineer")).decode(),
            "cv_filename": "sara-cv.pdf",
        },
    )
    assert app_resp.status_code == 201
    ref = app_resp.json()["reference"]

    # Mock external AI endpoint returning valid structured JSON score.
    def mock_ai_success(url, *, headers, json: dict, timeout, follow_redirects):
        assert url == "https://ai.example.test/v1/chat/completions"
        assert headers["Authorization"] == "Bearer sk-secret-key-9876"
        assert follow_redirects is False
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "content": '{"score": 91, "matched_keywords": ["Python", "FastAPI", "PostgreSQL"], "missing_keywords": ["CI/CD"], "summary": "Strong backend fit with directly matching stack."}'
                        }
                    }
                ]
            },
            request=httpx.Request("POST", url),
        )

    monkeypatch.setattr(applicant_matching.httpx, "post", mock_ai_success)
    scored = client.post(
        f"/api/v1/admin/applications/{ref}/score",
        headers={"Authorization": "Bearer hr_manager"},
    )
    assert scored.status_code == 200
    assert scored.json()["used_external_ai"] is True
    assert scored.json()["match"]["score"] == 91
    assert scored.json()["match"]["source"] == "external_ai"
    assert scored.json()["match"]["endpoint_name"] == "External Resume Scorer"

    # When external AI fails, gracefully fall back to local matching algorithm.
    def mock_ai_timeout(*args, **kwargs):
        raise httpx.ReadTimeout("timeout")

    monkeypatch.setattr(applicant_matching.httpx, "post", mock_ai_timeout)
    fallback = client.post(
        f"/api/v1/admin/applications/{ref}/score",
        headers={"Authorization": "Bearer hr_manager"},
    )
    assert fallback.status_code == 200
    assert fallback.json()["used_external_ai"] is False
    assert fallback.json()["match"]["source"] == "local_fallback"

    # Admin can update and delete endpoint.
    updated = client.patch(
        f"/api/v1/admin/settings/ai-endpoints/{ep['id']}",
        headers={"Authorization": "Bearer admin"},
        json={"enabled": False, "clear_api_key": True},
    )
    assert updated.status_code == 200
    assert updated.json()["enabled"] is False
    assert updated.json()["is_default"] is False
    assert updated.json()["has_api_key"] is False

    deleted = client.delete(
        f"/api/v1/admin/settings/ai-endpoints/{ep['id']}",
        headers={"Authorization": "Bearer admin"},
    )
    assert deleted.status_code == 204


def test_human_readable_reference_codes_and_info_sholit_email_routing(careers_env, monkeypatch):
    from datetime import UTC, datetime

    from app import email_service, notifications

    client = careers_env
    year = datetime.now(UTC).year

    # Clear legacy notification overrides so default info@sholit.com routing is verified.
    monkeypatch.delenv("SHOLIT_NOTIFICATION_TO", raising=False)
    monkeypatch.delenv("SHOLIT_APPLICATION_NOTIFICATION_TO", raising=False)
    monkeypatch.setattr(email_service, "configured", lambda: True)

    sent: list[tuple[str, object, dict]] = []
    monkeypatch.setattr(
        email_service,
        "send_quietly",
        lambda recipient, email, **kwargs: sent.append((recipient, email, kwargs)) or True,
    )

    first = client.post(
        "/api/v1/careers/backend-python-engineer/apply",
        json={
            "name": "Hanna Tesfaye",
            "email": "hanna@example.com",
            "cover_letter": "Experienced Python and FastAPI engineer applying for this opening.",
            "consent": True,
            "cv": base64.b64encode(make_pdf("Python FastAPI PostgreSQL Docker")).decode(),
            "cv_filename": "hanna-cv.pdf",
        },
    )
    assert first.status_code == 201
    first_body = first.json()
    expected_first = f"APP-{year}-0001"
    assert first_body["reference_code"] == expected_first

    second = client.post(
        "/api/v1/careers/backend-python-engineer/apply",
        json={
            "name": "Dawit Bekele",
            "email": "dawit@example.com",
            "cover_letter": "Backend developer with PostgreSQL and Docker experience.",
            "consent": True,
            "cv": base64.b64encode(make_pdf("Python PostgreSQL")).decode(),
            "cv_filename": "dawit-cv.pdf",
        },
    )
    assert second.status_code == 201
    assert second.json()["reference_code"] == f"APP-{year}-0002"

    # Verify staff alert went to info@sholit.com from info@sholit.com with reference + job title in subject & body.
    staff_recipient, staff_email, staff_opts = sent[0]
    assert staff_recipient == "info@sholit.com"
    assert staff_opts["from_address_override"] == "Sholit Technologies <info@sholit.com>"
    assert expected_first in staff_email.subject
    assert "Senior Python Backend Engineer" in staff_email.subject
    assert "Hanna Tesfaye" in staff_email.subject
    assert expected_first in staff_email.html and expected_first in staff_email.text
    assert "hanna@example.com" not in staff_email.html

    # Verify applicant confirmation has reference + job title in subject & body.
    cand_recipient, cand_email, cand_opts = sent[1]
    assert cand_recipient == "hanna@example.com"
    assert cand_opts["from_address_override"] == "Sholit Technologies <info@sholit.com>"
    assert expected_first in cand_email.subject
    assert "Senior Python Backend Engineer" in cand_email.subject
    assert expected_first in cand_email.html and expected_first in cand_email.text

    # Verify reference-code search and direct lookup endpoint.
    searched = client.get(
        f"/api/v1/admin/applications?search={expected_first}",
        headers={"Authorization": "Bearer hr_manager"},
    )
    assert searched.status_code == 200
    assert searched.json()["total"] == 1
    assert searched.json()["items"][0]["reference_code"] == expected_first

    looked_up = client.get(
        f"/api/v1/admin/applications/by-reference/{expected_first}",
        headers={"Authorization": "Bearer hr_manager"},
    )
    assert looked_up.status_code == 200
    assert looked_up.json()["id"] == first_body["reference"]

    # Verify decision email also carries human-readable reference code in subject & body.
    sent.clear()
    assert notifications.send_application_decision(
        first_body["reference"] if not isinstance(first_body["reference"], str) else __import__("uuid").UUID(first_body["reference"]),
        "hanna@example.com",
        "Senior Python Backend Engineer",
        "accepted",
    )
    _, decision_email, _ = sent[0]
    assert expected_first in decision_email.subject
    assert expected_first in decision_email.text


def test_rich_text_job_description_sanitization_and_matching(careers_env):
    client = careers_env
    rich_en = (
        '<h2 style="color: #102b46; text-align: left;">Core Responsibilities</h2>'
        '<p style="font-size: 16px; line-height: 1.8;">Build <strong style="color: #0055ad;">Kubernetes</strong> '
        'and <span style="background-color: #fef08a;">GraphQL</span> microservices.</p>'
        '<ul><li>Maintain <em>Terraform</em> infrastructure</li></ul>'
        '<script>alert("xss")</script>'
        '<p onclick="evil()" style="background-image: url(https://evil.test/x); color: #222222;">Safe text</p>'
        '<a href="javascript:alert(1)">Bad link</a>'
        '<a href="https://sholit.com/about">Good link</a>'
    )
    rich_am = (
        '<p style="font-family: \'Noto Sans Ethiopic\', Nyala, sans-serif; font-size: 17px; line-height: 1.9;">'
        '<strong>የሥራ ኃላፊነቶች</strong> — ዘመናዊ ሶፍትዌር መገንባት።</p>'
        '<iframe src="https://evil.test"></iframe>'
    )

    saved = client.put(
        "/api/v1/admin/content/careers/cloud-platform-engineer",
        headers={"Authorization": "Bearer hr_manager"},
        json={
            "title": "Cloud Platform Engineer",
            "summary": "Build Kubernetes and Terraform cloud platforms.",
            "body": rich_en,
            "title_am": "የክላውድ መድረክ መሐንዲስ",
            "summary_am": "ዘመናዊ የክላውድ አገልግሎቶችን መገንባት።",
            "body_am": rich_am,
            "published": True,
        },
    )
    assert saved.status_code == 200, saved.text
    body = saved.json()["body"]
    body_am = saved.json()["body_am"]

    assert "<script>" not in body and "alert(" not in body
    assert "onclick" not in body and "url(" not in body and "javascript:" not in body
    assert "color: #102b46" in body
    assert "background-color: #fef08a" in body
    assert "font-size: 16px" in body
    assert "line-height: 1.8" in body
    assert 'href="https://sholit.com/about"' in body
    assert 'rel="noopener noreferrer"' in body

    assert "<iframe" not in body_am
    assert "Noto Sans Ethiopic" in body_am
    assert "የሥራ ኃላፊነቶች" in body_am

    # Matching against the rich-HTML vacancy extracts clean technical requirements without HTML tags.
    app_resp = client.post(
        "/api/v1/careers/cloud-platform-engineer/apply",
        json={
            "name": "Cloud Candidate",
            "email": "cloud@example.com",
            "cover_letter": "I manage Kubernetes clusters, Terraform modules, and GraphQL APIs.",
            "consent": True,
            "cv": base64.b64encode(make_pdf("Kubernetes Terraform GraphQL microservices cloud engineer")).decode(),
            "cv_filename": "cloud-cv.pdf",
        },
    )
    assert app_resp.status_code == 201
    detail = client.get(
        f"/api/v1/admin/applications/{app_resp.json()['reference']}",
        headers={"Authorization": "Bearer hr_manager"},
    ).json()
    matched_lower = {k.lower() for k in detail["match"]["matched_keywords"]}
    assert "kubernetes" in matched_lower or "terraform" in matched_lower
    assert "style" not in matched_lower and "span" not in matched_lower and "fef08a" not in matched_lower
