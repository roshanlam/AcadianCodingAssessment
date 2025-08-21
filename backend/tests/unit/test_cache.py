import time
from concurrent.futures import ThreadPoolExecutor
from app.core.cache import TTLCache
from datetime import timedelta


def test_cache_set_get_and_hit_rate(monkeypatch):
    c = TTLCache(ttl_seconds=60, max_size=2)
    c.set("k1", 1)
    assert c.get("k1") == 1
    assert c.get("unknown") is None
    stats = c.stats()
    assert stats["hits"] == 1 and stats["misses"] == 1
    assert 0.0 <= c.hit_rate() <= 1.0

def test_cache_ttl_expiration(monkeypatch):
    c = TTLCache(ttl_seconds=1, max_size=10)

    base = c._now()
    monkeypatch.setattr(c, "_now", lambda: base)
    c.set("x", 42)

    # hop forward 2 seconds
    monkeypatch.setattr(c, "_now", lambda: base + timedelta(seconds=2))
    c._purge_expired()
    assert c.get("x") is None


def test_cache_lru_evict():
    c = TTLCache(ttl_seconds=60, max_size=2)
    c.set("a", 1); c.set("b", 2)
    # access a to make b LRU
    assert c.get("a") == 1
    c.set("c", 3)  # evicts b
    assert c.get("b") is None
    assert c.get("a") == 1
    assert c.get("c") == 3

def test_cache_thread_safety():
    c = TTLCache(ttl_seconds=60, max_size=100)
    def worker(i):
        c.set(f"k{i}", i)
        return c.get(f"k{i}")
    with ThreadPoolExecutor(max_workers=8) as ex:
        results = list(ex.map(worker, range(50)))
    assert results == list(range(50))
    assert c.size() <= 100
