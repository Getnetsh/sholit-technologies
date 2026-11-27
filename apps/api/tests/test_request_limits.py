from app import request_limits
from app.request_limits import RequestLimits


def run_request(chunks, headers=(), path="/api/v1/contact"):
    events = []
    received = []
    messages = iter(chunks)

    async def receive():
        return next(messages)

    async def send(message):
        events.append(message)

    async def inner(_scope, replay, _send):
        received.append(await replay())

    scope = {"type": "http", "method": "POST", "path": path, "headers": headers, "client": ("192.0.2.1", 1234)}
    operation = RequestLimits(inner)(scope, receive, send)
    try:
        operation.send(None)
    except StopIteration:
        pass
    else:
        raise AssertionError("The in-memory request unexpectedly suspended.")
    return events, received


def test_chunked_request_is_combined_and_replayed():
    events, received = run_request([
        {"type": "http.request", "body": b'{"name":', "more_body": True},
        {"type": "http.request", "body": b'"Sample"}'},
    ])
    assert not events
    assert received == [{"type": "http.request", "body": b'{"name":"Sample"}', "more_body": False}]


def test_both_declared_and_streamed_request_sizes_are_bounded():
    declared, forwarded = run_request([], headers=[(b"content-length", b"32769")])
    assert declared[0]["status"] == 413
    assert not forwarded
    streamed, forwarded = run_request([
        {"type": "http.request", "body": b"x" * 32768, "more_body": True},
        {"type": "http.request", "body": b"x"},
    ])
    assert streamed[0]["status"] == 413
    assert not forwarded


def test_peer_group_quota_expires_and_buckets_are_bounded(monkeypatch):
    now = 100.0
    monkeypatch.setattr(request_limits, "monotonic", lambda: now)
    middleware = RequestLimits(None)
    middleware.MAX_BUCKETS = 2
    assert middleware.allow("peer", "inquiries", 1)
    assert not middleware.allow("peer", "inquiries", 1)
    assert middleware.allow("peer", "applications", 1)
    assert not middleware.allow("second peer", "inquiries", 1)
    now += middleware.WINDOW_SECONDS
    assert middleware.allow("second peer", "inquiries", 1)
