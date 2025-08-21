def test_cache_status_returns_stats_dict(client):
    r = client.get("/cache/status")
    assert r.status_code == 200
    body = r.json()
    assert isinstance(body, dict) and {"hits","misses"} <= set(body.keys())
