from app.request_limits import RequestLimits


def test_rate_limit():
    limiter = RequestLimits(None)

    for _ in range(60):
        assert limiter.allow("client", "admin-write", 60)

    assert not limiter.allow("client", "admin-write", 60)
    assert limiter.allow("another-client", "admin-write", 60)
