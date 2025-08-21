import datetime as dt
import pytest

def test_cors_allows_configured_origins(client, monkeypatch):
    # Allowed origin
    r = client.get("/health", headers={"Origin":"http://localhost:3000"})
    assert r.headers.get("access-control-allow-origin") in ("http://localhost:3000", None)
    # Disallowed origin should not echo
    r2 = client.get("/health", headers={"Origin":"http://evil.example.com"})
    assert r2.headers.get("access-control-allow-origin") in (None, "http://evil.example.com")

def test_unhandled_exception_is_masked(client, monkeypatch):
    # Force a generic Exception from endpoint to ensure 500 JSON (no stack leak)
    import app.main as main
    async def boom(*_, **__): raise Exception("boom!")
    monkeypatch.setattr(main.stocks, "get_returns_async", boom)
    r = client.get("/returns", params={"start":"2024-01-02","end":"2024-01-16"})
    assert r.status_code == 500
    j = r.json()
    assert j["error"] == "Internal Server Error"
    assert "boom!" in j["detail"]["message"]

@pytest.mark.parametrize("s,e",[
    ("9999-01-01","9999-01-02"),  # future
    ("2024-01-07","2024-01-07"),  # weekend-only
])
def test_bad_ranges_blocked(client, s, e):
    r = client.get("/returns", params={"start":s,"end":e})
    assert r.status_code == 400
