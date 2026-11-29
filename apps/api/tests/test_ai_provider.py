"""AI provider and public assistant regression tests."""

import httpx
import pytest

from app.ai_config import load_ai_config

from app import ai_provider

from app.assistant import Question, chat


@pytest.fixture(autouse=True)
def isolated_provider(monkeypatch):

    monkeypatch.setenv("AI_PROVIDER", "enabled")
    monkeypatch.setenv("AI_API_URL", "https://ai.example.test/v1/responses")
    monkeypatch.setenv("AI_MODEL", "test-model")
    monkeypatch.setenv("AI_API_KEY", "fictional-test-key")

    ai_provider.requests.clear()

    def deny_network(*args, **kwargs):

        raise AssertionError(
            "Unexpected external network request"
        )

    monkeypatch.setattr(
        ai_provider.httpx,
        "post",
        deny_network,
    )

    yield

    ai_provider.requests.clear()


def successful_payload():

    return {
        "status": "completed",
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{
                "type": "output_text",
                "text": "Sholit develops software.",
            }],
        }],
        "usage": {
            "input_tokens": 25,
            "output_tokens": 8,
        },
    }


def mock_response(monkeypatch, payload, status=200):

    def post(url, **kwargs):

        return httpx.Response(
            status,
            json=payload,
            request=httpx.Request("POST", url),
        )

    monkeypatch.setattr(
        ai_provider.httpx,
        "post",
        post,
    )


def test_provider_configuration():

    config = load_ai_config()

    assert config.enabled
    assert config.model == "test-model"
    assert "fictional-test-key" not in repr(config)


def test_provider_disabled_by_default(monkeypatch):

    monkeypatch.delenv("AI_PROVIDER")

    assert not load_ai_config().enabled

    assert ai_provider.generate_text(
        "Instructions",
        "Question",
    ).status == "disabled"


def test_missing_api_key(monkeypatch):

    monkeypatch.delenv("AI_API_KEY")

    assert not load_ai_config().enabled


def test_unknown_provider(monkeypatch):

    monkeypatch.setenv("AI_PROVIDER", "unknown")

    assert not load_ai_config().enabled


def test_successful_generation(monkeypatch):

    mock_response(
        monkeypatch,
        successful_payload(),
    )

    result = ai_provider.generate_text(
        "Instructions",
        "Question",
    )

    assert result.status == "success"
    assert result.text == "Sholit develops software."
    assert result.input_tokens == 25
    assert result.output_tokens == 8


def test_private_provider_request(monkeypatch):

    def post(url, **kwargs):

        assert url == "https://ai.example.test/v1/responses"
        assert kwargs["json"]["store"] is False
        assert kwargs["follow_redirects"] is False
        assert kwargs["json"]["max_output_tokens"] == 300
        assert kwargs["json"]["input"][0]["role"] == "user"

        assert kwargs["headers"]["Authorization"] == (
            "Bearer fictional-test-key"
        )

        return httpx.Response(
            200,
            json=successful_payload(),
            request=httpx.Request("POST", url),
        )

    monkeypatch.setattr(
        ai_provider.httpx,
        "post",
        post,
    )

    assert ai_provider.generate_text(
        "Instructions",
        "Question",
    ).status == "success"


@pytest.mark.parametrize(
    "payload",
    [
        None,
        [],
        "invalid",
        {"status": "completed", "output": None},
        {"status": "completed", "output": []},
        {"status": "completed", "output": [None]},
    ],
)
def test_malformed_provider_response(payload):

    assert (
        ai_provider.extract_response(payload).status
        == "invalid_response"
    )


def test_incomplete_response():

    assert ai_provider.extract_response({
        "status": "incomplete",
        "output": [],
    }).status == "incomplete"


def test_provider_refusal():

    payload = successful_payload()

    payload["output"][0]["content"] = [{
        "type": "refusal",
        "refusal": "Unable to answer.",
    }]

    assert (
        ai_provider.extract_response(payload).status
        == "refused"
    )


@pytest.mark.parametrize(
    "status, expected",
    [
        (401, "provider_error"),
        (403, "provider_error"),
        (429, "rate_limited"),
        (500, "provider_error"),
        (503, "provider_error"),
    ],
)
def test_provider_errors(
    monkeypatch,
    status,
    expected,
):

    mock_response(
        monkeypatch,
        {"error": "Internal provider information"},
        status,
    )

    result = ai_provider.generate_text(
        "Instructions",
        "Question",
    )

    assert result.status == expected
    assert result.text is None


def test_provider_timeout(monkeypatch):

    def fail(*args, **kwargs):
        raise httpx.ReadTimeout("Private diagnostic")

    monkeypatch.setattr(
        ai_provider.httpx,
        "post",
        fail,
    )

    result = ai_provider.generate_text(
        "Instructions",
        "Question",
    )

    assert result.status == "timeout"
    assert result.text is None


def test_rate_limit():

    for _ in range(12):
        assert ai_provider.provider_slot()

    assert not ai_provider.provider_slot()


def test_concurrency_limit():

    assert ai_provider.concurrency.acquire()
    assert ai_provider.concurrency.acquire()

    try:

        result = ai_provider.generate_text(
            "Instructions",
            "Question",
        )

        assert result.status == "busy"

    finally:

        ai_provider.concurrency.release()
        ai_provider.concurrency.release()


@pytest.mark.parametrize(
    "instructions, question, tokens",
    [
        ("", "Question", 300),
        ("Instructions", "", 300),
        ("x" * 12001, "Question", 300),
        ("Instructions", "x" * 8001, 300),
        ("Instructions", "Question", 0),
        ("Instructions", "Question", 1501),
        ("Instructions", "Question", True),
    ],
)
def test_input_limits(instructions, question, tokens):

    assert ai_provider.generate_text(
        instructions,
        question,
        tokens,
    ).status == "invalid_input"


def test_english_offline_fallback(monkeypatch):

    monkeypatch.setenv("AI_PROVIDER", "disabled")

    result = chat(
        Question(message="What software can you build?")
    )

    assert "software" in result.answer.lower()
    assert "/services/custom-software" in result.links


def test_amharic_offline_fallback(monkeypatch):

    monkeypatch.setenv("AI_PROVIDER", "disabled")

    result = chat(
        Question(
            message="\u1235\u1208 \u1355\u122e\u1300\u12ad\u1275 \u1218\u1228\u1303",
            language="am",
        )
    )

    assert "/request-a-project" in result.links
    assert any(
        "\u1200" <= character <= "\u137f"
        for character in result.answer
    )


def test_unknown_question_skips_provider():

    result = chat(
        Question(message="Where is your office?")
    )

    assert result.links == ["/contact"]


def test_assistant_provider_failure_fallback(monkeypatch):

    mock_response(monkeypatch, {}, 503)

    result = chat(
        Question(message="What software do you build?")
    )

    assert "software" in result.answer.lower()
    assert "/services/custom-software" in result.links


def test_assistant_provider_success(monkeypatch):

    mock_response(
        monkeypatch,
        successful_payload(),
    )

    result = chat(
        Question(message="What software do you build?")
    )

    assert result.answer == "Sholit develops software."
    assert "/contact" in result.links
