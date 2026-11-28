from app.ai_monitor import usage_monitor
"""Reusable bounded AI provider communication."""

from collections import deque
from dataclasses import dataclass
from threading import Lock, BoundedSemaphore
from time import monotonic

import httpx

from app.ai_config import load_ai_config


OPENAI_ENDPOINT = "https://api.openai.com/v1/responses"

MAX_REQUESTS_PER_MINUTE = 12
MAX_CONCURRENT_REQUESTS = 2

MAX_INSTRUCTIONS = 12000
MAX_INPUT = 8000
MAX_OUTPUT_TOKENS = 1500

requests: deque[float] = deque()

lock = Lock()

concurrency = BoundedSemaphore(
    MAX_CONCURRENT_REQUESTS
)


@dataclass(frozen=True)
class AIResult:

    status: str
    text: str | None = None

    input_tokens: int | None = None
    output_tokens: int | None = None


def provider_slot() -> bool:

    now = monotonic()

    with lock:

        while requests and requests[0] <= now - 60:
            requests.popleft()

        if len(requests) >= MAX_REQUESTS_PER_MINUTE:
            return False

        requests.append(now)

        return True


def token_count(value):

    if type(value) is int and value >= 0:
        return value

    return None


def extract_response(payload) -> AIResult:

    if not isinstance(payload, dict):
        return AIResult(status="invalid_response")

    if payload.get("status") != "completed":
        return AIResult(status="incomplete")

    output = payload.get("output")

    if not isinstance(output, list):
        return AIResult(status="invalid_response")

    answers = []

    for item in output:

        if not isinstance(item, dict):
            continue

        if (
            item.get("type") != "message"
            or item.get("role") != "assistant"
        ):
            continue

        content = item.get("content")

        if not isinstance(content, list):
            continue

        for part in content:

            if not isinstance(part, dict):
                continue

            if part.get("type") == "refusal":
                return AIResult(status="refused")

            if part.get("type") != "output_text":
                continue

            value = part.get("text")

            if isinstance(value, str) and value.strip():
                answers.append(value.strip())

    if not answers:
        return AIResult(status="invalid_response")

    usage = payload.get("usage")

    if not isinstance(usage, dict):
        usage = {}

    return AIResult(
        status="success",
        text=chr(10).join(answers)[:6000],
        input_tokens=token_count(
            usage.get("input_tokens")
        ),
        output_tokens=token_count(
            usage.get("output_tokens")
        ),
    )


def _generate_text(
    instructions: str,
    user_input: str,
    max_output_tokens: int = 300,
) -> AIResult:

    if (
        not isinstance(instructions, str)
        or not instructions.strip()
        or len(instructions) > MAX_INSTRUCTIONS
        or not isinstance(user_input, str)
        or not user_input.strip()
        or len(user_input) > MAX_INPUT
        or type(max_output_tokens) is not int
        or not 1 <= max_output_tokens <= MAX_OUTPUT_TOKENS
    ):
        return AIResult(status="invalid_input")

    settings = load_ai_config()

    if not settings.enabled:
        return AIResult(status="disabled")

    if not concurrency.acquire(blocking=False):
        return AIResult(status="busy")

    try:

        if not provider_slot():
            return AIResult(status="rate_limited")

        response = httpx.post(
            OPENAI_ENDPOINT,

            headers={
                "Authorization": (
                    f"Bearer {settings.api_key}"
                ),
                "Content-Type": "application/json",
            },

            json={
                "model": settings.model,
                "store": False,
                "max_output_tokens": max_output_tokens,
                "instructions": instructions,
                "input": [
                    {
                        "role": "user",
                        "content": user_input,
                    }
                ],
            },

            timeout=settings.timeout_seconds,
            follow_redirects=False,
        )

        response.raise_for_status()

        return extract_response(response.json())

    except httpx.TimeoutException:

        return AIResult(status="timeout")

    except httpx.HTTPStatusError as error:

        if error.response.status_code == 429:
            return AIResult(status="rate_limited")

        return AIResult(status="provider_error")

    except (httpx.HTTPError, ValueError, TypeError):

        return AIResult(status="provider_error")

    finally:

        concurrency.release()


def generate_text(
    instructions: str,
    user_input: str,
    max_output_tokens: int = 300,
) -> AIResult:

    result = _generate_text(
        instructions,
        user_input,
        max_output_tokens,
    )

    usage_monitor.record(result)

    return result
