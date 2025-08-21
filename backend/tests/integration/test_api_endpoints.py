import datetime as dt
from app.core.exceptions import RateLimitException
import app.main as main

def test_health_endpoint(client):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert isinstance(body["cache_size"], int)
    assert 0.0 <= body["cache_hit_rate"] <= 1.0
    assert "timestamp" in body

def test_returns_endpoint_ok(client):
    res = client.get("/returns", params={"start":"2024-01-02", "end":"2024-01-16"})
    assert res.status_code == 200
    data = res.json()
    # payload is root model: dict[str, list[ReturnData]], ensure alias "return"
    first_sym = next(iter(data.keys()))
    first_row = data[first_sym][0]
    assert "return" in first_row and "return_value" not in first_row

def test_stats_endpoint_ok(client):
    res = client.get("/stats", params={"start":"2024-01-02", "end":"2024-01-16"})
    assert res.status_code == 200
    stats = res.json()
    assert "AAPL" in stats and "symbol" in stats["AAPL"]

def test_returns_validation_error(client):
    res = client.get("/returns", params={"start":"2024-01-16", "end":"2024-01-02"})
    assert res.status_code == 400
    j = res.json()
    assert j["error"] and "End date must be after" in j["error"]

def test_rate_limit_bubbles_as_429(client, monkeypatch):
    async def raise_rl(*args, **kwargs):
        raise RateLimitException()
    monkeypatch.setattr(main.stocks, "get_returns_async", raise_rl)
    res = client.get("/returns", params={"start":"2024-01-02", "end":"2024-01-16"})
    assert res.status_code == 429
    assert res.json()["error"] == "Rate limit exceeded"
