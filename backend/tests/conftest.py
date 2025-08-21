import asyncio
import datetime as dt
from typing import Dict, List
import pandas as pd
import numpy as np
import pytest
from fastapi.testclient import TestClient
import os, sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import app.main as main
from app.models import DateRange, ReturnData

# ---------- Event loop ----------
@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()

# ---------- Fake market dataframe helpers ----------
def _df_multiindex(symbols=("AAPL","MSFT"), start=dt.date(2024,1,2), days=10) -> pd.DataFrame:
    idx = pd.date_range(start=start, periods=days, freq="B")  # business days
    frames = {}
    for s in symbols:
        # make a simple price series that increases then dips
        prices = np.linspace(100, 110, len(idx)) + (1 if s == "AAPL" else -1)
        frames[s] = pd.DataFrame(
            {
                "Open": prices - 0.5,
                "High": prices + 0.5,
                "Low": prices - 1.0,
                "Close": prices,
                "Adj Close": prices,
                "Volume": np.full(len(idx), 1_000_000),
            },
            index=idx,
        )
    df = pd.concat(frames, axis=1)
    df.index = pd.DatetimeIndex(df.index).tz_localize(None)
    return df

@pytest.fixture
def fake_market_df():
    return _df_multiindex()

# ---------- Patch yfinance.download globally for tests ----------
@pytest.fixture(autouse=True)
def mock_yfinance(monkeypatch, fake_market_df):
    import yfinance as yf
    def fake_download(*args, **kwargs):
        # emulate provider occasionally returning non-multiindex for single symbol
        syms = kwargs.get("tickers", [])
        if isinstance(syms, list) and len(syms) == 1:
            s = syms[0]
            df = fake_market_df.loc[:, (s, slice(None))]
            df.columns = df.columns.droplevel(0)  # drop MultiIndex -> single-level
            return df
        return fake_market_df
    monkeypatch.setattr(yf, "download", fake_download)
    yield

# ---------- FastAPI TestClient ----------
@pytest.fixture
def client():
    # ensure clean cache per test
    main.cache.clear()
    return TestClient(main.app, raise_server_exceptions=False)


# ---------- Small utility fixtures ----------
@pytest.fixture
def sample_range():
    return DateRange(start_date=dt.date(2024,1,2), end_date=dt.date(2024,1,16))

@pytest.fixture
def sample_returns(sample_range) -> Dict[str, List[ReturnData]]:
    # compute deterministic returns from fake df
    df = _df_multiindex()
    out = {}
    for sym in ("AAPL", "MSFT"):
        close = df[(sym, "Close")].sort_index()
        mask = (close.index.date >= sample_range.start_date) & (close.index.date <= sample_range.end_date)
        idx = close.index[mask]
        ret = close.pct_change().reindex(idx).dropna()
        out[sym] = [
            ReturnData(date=d.date(), return_value=round(float(r), 6), close_price=round(float(c), 2))
            for d, r, c in zip(ret.index, ret.values, close.reindex(ret.index).values)
        ]
    return out
