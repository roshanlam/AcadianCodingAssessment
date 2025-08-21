import datetime as dt
import numpy as np
import hypothesis.strategies as st
from hypothesis import given, settings, HealthCheck
from app.models import DateRange, ReturnData
from app.utils import validate_date_range
from app.services.stocks import StockService
from app.core.cache import TTLCache

# dates within last 8 years to satisfy 10y cap
date_st = st.dates(min_value=dt.date.today() - dt.timedelta(days=8*365),
                   max_value=dt.date.today())

@given(start=date_st, delta=st.integers(min_value=0, max_value=400))
@settings(suppress_health_check=[HealthCheck.function_scoped_fixture], max_examples=60)
def test_validate_date_range_never_crashes(start, delta):
    end = start + dt.timedelta(days=delta)
    rng = DateRange(start_date=start, end_date=min(end, dt.date.today()))
    try:
        validate_date_range(rng)
    except Exception as e:
        # allowable: ValidationException; point is "no crash"
        assert type(e).__name__ in {"ValidationException"}

def test_stats_properties(sample_returns):
    svc = StockService(cache=TTLCache())
    stats = svc.calculate_statistics(sample_returns)
    for s in stats.values():
        # sharpe 0 if std_dev 0; else finite
        if s.std_dev == 0.0:
            assert s.sharpe_ratio == 0.0
        else:
            assert np.isfinite(s.sharpe_ratio)
        assert s.trading_days == len(sample_returns[s.symbol])
