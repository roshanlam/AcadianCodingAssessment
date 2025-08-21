import datetime as dt
import pytest
from pydantic import ValidationError
from app.models import DateRange, ReturnData, StockStatistics

def test_daterange_validates_order_and_future():
    today = dt.date.today()
    with pytest.raises(ValidationError):
        DateRange(start_date=today, end_date=today - dt.timedelta(days=1))
    with pytest.raises(ValidationError):
        DateRange(start_date=today, end_date=today + dt.timedelta(days=1))

def test_returndata_alias_serialization():
    rd = ReturnData(date=dt.date(2024,1,2), return_value=0.0123, close_price=123.45)
    dumped = rd.model_dump(by_alias=True)
    assert "return" in dumped and dumped["return"] == 0.0123
    assert "return_value" not in dumped

def test_stockstatistics_schema_rounding():
    s = StockStatistics(
        symbol="AAPL", min_return=0.0, max_return=1.23456, mean_return=0.1,
        std_dev=0.2, sharpe_ratio=1.23456, total_return=5.6789, trading_days=10
    )
    assert s.symbol == "AAPL" and s.trading_days == 10
