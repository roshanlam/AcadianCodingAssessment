import time
from concurrent.futures import ThreadPoolExecutor
from app.core.cache import TTLCache

def test_cache_under_pressure():
    c = TTLCache(ttl_seconds=1, max_size=200)
    def writer(i):
        c.set(f"k{i}", i)
        return True
    def reader(i):
        _ = c.get(f"k{i%100}")
        return True
    with ThreadPoolExecutor(max_workers=16) as ex:
        res1 = list(ex.map(writer, range(1000)))
        res2 = list(ex.map(reader, range(2000)))
    assert all(res1) and all(res2)
    assert 0 <= c.hit_rate() <= 1.0
