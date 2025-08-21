from app.core.cache import TTLCache
from datetime import timedelta

def test_hit_rate_zero_and_clear_resets():
    c = TTLCache(ttl_seconds=10, max_size=10)
    # no gets yet -> denominator 0 => 0.0
    assert c.hit_rate() == 0.0
    assert c.stats() == {"hits": 0, "misses": 0}

    c.set("a", 1); _ = c.get("a")  # hit
    _ = c.get("b")                 # miss
    assert c.stats()["hits"] == 1 and c.stats()["misses"] == 1
    assert 0.0 <= c.hit_rate() <= 1.0

    c.clear()
    assert c.stats() == {"hits": 0, "misses": 0}
    assert c.size() == 0
    assert c.hit_rate() == 0.0
