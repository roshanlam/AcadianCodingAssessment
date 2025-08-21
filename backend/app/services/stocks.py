from __future__ import annotations
import asyncio
import math
import random
import time
from datetime import date, timedelta
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd
import yfinance as yf

from app.core.cache import TTLCache
from app.core.exceptions import MarketDataException, RateLimitException
from app.models import DateRange, ReturnData, StockStatistics

MAG7 = ("MSFT", "AAPL", "GOOGL", "AMZN", "NVDA", "META", "TSLA")

class StockService:
    def __init__(self, cache: TTLCache, default_symbols: tuple[str, ...] = MAG7):
        self.cache = cache
        self.default_symbols = default_symbols

    # ---------- Public ----------

    async def get_returns_async(self, rng: DateRange, symbols: List[str] | None = None) -> Dict[str, List[ReturnData]]:
        return await asyncio.to_thread(self.get_returns, rng, symbols)

    def get_returns(self, rng: DateRange, symbols: List[str] | None = None) -> Dict[str, List[ReturnData]]:
        syms = tuple(sorted(symbols or self.default_symbols))
        key = TTLCache.key_for(rng.start_date.isoformat(), rng.end_date.isoformat(), syms)

        cached = self.cache.get(key)
        if cached is not None:
            return cached

        df = self._download_bulk(syms, rng)
        results: Dict[str, List[ReturnData]] = {sym: self._symbol_returns(df, sym, rng) for sym in syms}

        if any(results.values()):
            self.cache.set(key, results)
        return results

    def calculate_statistics(self, data: Dict[str, List[ReturnData]]) -> Dict[str, StockStatistics]:
        out: Dict[str, StockStatistics] = {}
        for sym, rows in data.items():
            if not rows:
                out[sym] = self._empty_stats(sym); continue
            arr = np.asarray([r.return_value for r in rows], dtype=float)
            arr = arr[~np.isnan(arr)]
            if arr.size == 0:
                out[sym] = self._empty_stats(sym); continue

            mn, mx = float(arr.min()), float(arr.max())
            mean, std = float(arr.mean()), float(arr.std())
            sharpe = (mean * 252.0) / (std * math.sqrt(252.0)) if std > 0 else 0.0
            total = float(np.prod(1.0 + arr) - 1.0)

            out[sym] = StockStatistics(
                symbol=sym,
                min_return=round(mn * 100, 4),
                max_return=round(mx * 100, 4),
                mean_return=round(mean * 100, 4),
                std_dev=round(std * 100, 4),
                sharpe_ratio=round(sharpe, 4),
                total_return=round(total * 100, 4),
                trading_days=arr.size,
            )
        return out

    # ---------- Internals ----------

    def _download_bulk(self, symbols: Tuple[str, ...], rng: DateRange) -> pd.DataFrame:
        start = (rng.start_date - timedelta(days=5)).isoformat()
        end = (rng.end_date + timedelta(days=1)).isoformat()

        last_exc: Exception | None = None
        for attempt in range(3):
            try:
                df = yf.download(
                    tickers=list(symbols),
                    start=start,
                    end=end,
                    interval="1d",
                    auto_adjust=True,
                    group_by="ticker",
                    threads=True,
                    progress=False,
                )

                # Empty frame check (common with provider issues)
                if df is None or (isinstance(df, pd.DataFrame) and df.empty):
                    raise MarketDataException("Empty data frame from provider", details={"attempt": attempt + 1})

                # Normalize to MultiIndex columns
                if not isinstance(df.columns, pd.MultiIndex):
                    if len(symbols) == 1:
                        df = pd.concat({symbols[0]: df}, axis=1)
                    else:
                        # unlikely fallback: treat as first symbol
                        df = pd.concat({symbols[0]: df}, axis=1)

                # Ensure tz-naive DatetimeIndex
                if not isinstance(df.index, pd.DatetimeIndex):
                    df.index = pd.to_datetime(df.index, errors="coerce")
                df = df[~df.index.isna()]
                df.index = df.index.tz_localize(None)

                return df

            except Exception as e:
                last_exc = e
                msg = str(e).lower()
                if "rate" in msg and "limit" in msg or "too many requests" in msg:
                    # Bubble a clean 429
                    raise RateLimitException()
                # exponential backoff + jitter: 0.4s, ~0.8s, ~1.6s
                time.sleep((0.4 * (2 ** attempt)) + random.uniform(0, 0.15))

        raise MarketDataException("Failed to download market data", details={"error": str(last_exc)})

    @staticmethod
    def _symbol_returns(df: pd.DataFrame, symbol: str, rng: DateRange) -> List[ReturnData]:
        # Slice once; exit if symbol missing
        try:
            sym_df = df.loc[:, (symbol, slice(None))]
        except KeyError:
            return []

        if (symbol, "Close") not in sym_df.columns:
            return []

        close = sym_df[(symbol, "Close")].copy()
        close = close.sort_index()

        # Vectorized returns (for log returns: np.log(close).diff())
        ret = close.pct_change()

        # Vectorized date mask
        mask = (close.index.date >= rng.start_date) & (close.index.date <= rng.end_date)
        idx = close.index[mask]
        if idx.size == 0:
            return []

        out_df = pd.DataFrame({
            "date": idx.date,
            "ret": ret.reindex(idx).to_numpy(),
            "close": close.reindex(idx).to_numpy(),
        }).dropna()

        if out_df.empty:
            return []

        return [
            ReturnData(date=d, return_value=round(float(r), 6), close_price=round(float(c), 2))
            for d, r, c in zip(out_df["date"], out_df["ret"], out_df["close"])
        ]

    @staticmethod
    def _empty_stats(symbol: str) -> StockStatistics:
        return StockStatistics(
            symbol=symbol,
            min_return=0,
            max_return=0,
            mean_return=0,
            std_dev=0,
            sharpe_ratio=0,
            total_return=0,
            trading_days=0,
        )
