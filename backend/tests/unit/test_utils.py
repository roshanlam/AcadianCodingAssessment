import datetime as dt
from types import SimpleNamespace
import pytest
from app.utils import _weekdays_in_range, validate_date_range
from app.core.exceptions import ValidationException

def test_weekdays_in_range_basic():
    mon = dt.date(2024, 1, 1)  # Mon
    fri = dt.date(2024, 1, 5)  # Fri
    sat = dt.date(2024, 1, 6)
    assert _weekdays_in_range(mon, fri) == 5
    assert _weekdays_in_range(sat, sat) == 0  # weekend only

def test_validate_date_range_constraints():
    today = dt.date.today()

    def ns(s, e):
        return SimpleNamespace(start_date=s, end_date=e)

    with pytest.raises(ValidationException):
        validate_date_range(ns(today, today - dt.timedelta(days=1)))
    with pytest.raises(ValidationException):
        validate_date_range(ns(today, today + dt.timedelta(days=1)))
    with pytest.raises(ValidationException):
        validate_date_range(ns(today - dt.timedelta(days=3650 + 1), today))
    with pytest.raises(ValidationException):
        validate_date_range(ns(today - dt.timedelta(days=731), today))

    # weekend-only selected
    sat = dt.date(2024, 1, 6); sun = dt.date(2024, 1, 7)
    with pytest.raises(ValidationException):
        validate_date_range(ns(sat, sun))
