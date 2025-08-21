import datetime as dt
from app.core.exceptions import ValidationException
from app.models import DateRange

def _weekdays_in_range(d1: dt.date, d2: dt.date) -> int:
    days = (d2 - d1).days + 1
    full_weeks, extra = divmod(days, 7)
    weekdays = full_weeks * 5
    for i in range(extra):
        if (d1.weekday() + i) % 7 < 5:
            weekdays += 1
    return weekdays

def validate_date_range(r: DateRange) -> None:
    if r.end_date < r.start_date:
        raise ValidationException("End date must be after or equal to start date")
    if r.end_date > dt.date.today():
        raise ValidationException("End date cannot be in the future")
    if (r.end_date - r.start_date).days > 730:
        raise ValidationException("Date range cannot exceed 2 years")
    if r.start_date < dt.date.today() - dt.timedelta(days=3650):
        raise ValidationException("Start date cannot be more than 10 years in the past")
    if _weekdays_in_range(r.start_date, r.end_date) == 0:
        raise ValidationException("Selected range has no weekdays (markets closed on weekends)")
