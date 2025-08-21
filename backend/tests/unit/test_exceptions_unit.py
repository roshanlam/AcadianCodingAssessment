from app.core.exceptions import AppException, ValidationException, RateLimitException, MarketDataException

def test_exception_bases_and_fields():
    e = AppException("x", status_code=418, details={"a":1})
    assert e.message == "x" and e.status_code == 418 and e.details == {"a":1}

    v = ValidationException("bad", details={"field":"end_date"})
    assert v.status_code == 400 and v.details["field"] == "end_date"

    r = RateLimitException()
    assert r.status_code == 429 and "Rate limit" in r.message

    m = MarketDataException("oops", details={"attempt":1})
    assert m.status_code == 503 and m.details["attempt"] == 1
