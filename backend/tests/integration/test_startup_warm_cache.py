import app.main as main
from fastapi.testclient import TestClient

def test_startup_warms_cache(monkeypatch):
    called = {"n": 0}
    async def fake_warmup(*args, **kwargs):
        called["n"] += 1
        return {}
    monkeypatch.setattr(main.stocks, "get_returns_async", fake_warmup)
    with TestClient(main.app) as _:
        pass
    assert called["n"] == 1
