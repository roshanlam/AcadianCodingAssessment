import datetime as dt
import numpy as np
from app.services.stocks import StockService, MAG7
from app.core.cache import TTLCache
from app.models import DateRange

def test_download_bulk_normalizes_and_uses_cache(fake_market_df, monkeypatch):
    cache = TTLCache(ttl_seconds=600, max_size=10)
    svc = StockService(cache=cache, default_symbols=("AAPL","MSFT"))
    rng = DateRange(start_date=dt.date(2024,1,2), end_date=dt.date(2024,1,16))

    # first call: populate cache
    out1 = svc.get_returns(rng)
    assert "AAPL" in out1 and "MSFT" in out1
    # second call: from cache (yfinance mocked globally but we also assert hit via size)
    out2 = svc.get_returns(rng)
    assert out1 == out2
    assert cache.size() == 1  # one cached key for both symbols

def test_calculate_statistics_basic(sample_returns):
    cache = TTLCache()
    svc = StockService(cache=cache, default_symbols=("AAPL","MSFT"))
    stats = svc.calculate_statistics(sample_returns)
    for sym, s in stats.items():
        assert s.symbol == sym
        assert s.trading_days > 0
        assert -100.0 <= s.min_return <= 100.0
        assert -100.0 <= s.max_return <= 100.0
        assert -100.0 <= s.total_return <= 1000.0

def test_rate_limit_escalates(monkeypatch):
    from app.core.exceptions import RateLimitException
    import yfinance as yf

    def boom(*_, **__):
        raise Exception("Too many requests: rate limit exceeded")

    monkeypatch.setattr(yf, "download", boom)
    cache = TTLCache()
    svc = StockService(cache=cache, default_symbols=("AAPL",))
    rng = DateRange(start_date=dt.date(2024,1,2), end_date=dt.date(2024,1,16))
    try:
        svc.get_returns(rng)
        assert False, "Expected RateLimitException"
    except RateLimitException:
        pass

def test_symbol_missing_returns_empty(monkeypatch, fake_market_df):
    # Remove a symbol's columns to emulate missing ticker
    df = fake_market_df.drop(columns=[("MSFT","Open"), ("MSFT","High"), ("MSFT","Low"),
                                      ("MSFT","Close"), ("MSFT","Adj Close"), ("MSFT","Volume")])
    import yfinance as yf
    monkeypatch.setattr(yf, "download", lambda *a, **k: df)
    cache = TTLCache()
    svc = StockService(cache=cache, default_symbols=("AAPL","MSFT"))
    rng = DateRange(start_date=dt.date(2024,1,2), end_date=dt.date(2024,1,16))
    out = svc.get_returns(rng)
    assert out["AAPL"] and out["MSFT"] == []
