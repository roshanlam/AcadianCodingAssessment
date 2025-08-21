"""
MAG7 Return Viewer - Simple, robust FastAPI (Pydantic v2)
"""
import os
from datetime import date, timedelta, datetime
from typing import Dict, List

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from app.core.cache import TTLCache
from app.core.exceptions import register_exception_handlers
from app.core.logging import setup_logging
from app.models import DateRange, ReturnData, StockStatistics, StockReturns
from app.services.stocks import StockService
from app.utils import validate_date_range
from pydantic import ValidationError as PydValidationError
from app.core.exceptions import ValidationException

# ---- Logging ----
setup_logging(os.getenv("LOG_LEVEL", "INFO"))

# ---- Config ----
APP_NAME = "MAG7 Return Viewer API"
APP_VERSION = "1.3.0"

CORS_ALLOW_ORIGINS = [
    o for o in os.getenv("CORS_ALLOW_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",") if o
]

CACHE_TTL_SECONDS = int(os.getenv("CACHE_TTL_SECONDS", "3600"))
CACHE_MAX_SIZE = int(os.getenv("CACHE_MAX_SIZE", "100"))

# ---- App ----
app = FastAPI(title=APP_NAME, version=APP_VERSION, description="Fast, simple MAG7 returns API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOW_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- Services ----
cache = TTLCache(ttl_seconds=CACHE_TTL_SECONDS, max_size=CACHE_MAX_SIZE)
stocks = StockService(cache=cache)

register_exception_handlers(app)

# Optional warmup
@app.on_event("startup")
async def warm_cache() -> None:
    try:
        end = date.today()
        start = end - timedelta(days=30)
        await stocks.get_returns_async(DateRange(start_date=start, end_date=end))
    except Exception:
        # Non-fatal
        pass

# ---- Routes ----

@app.get("/health")
def health() -> Dict[str, object]:
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "cache_size": cache.size(),
        "cache_hit_rate": cache.hit_rate(),
    }

@app.get("/returns", response_model=StockReturns)
async def get_returns(
    start: date = Query(..., description="YYYY-MM-DD"),
    end: date = Query(..., description="YYYY-MM-DD"),
) -> StockReturns:
    try:
        rng = DateRange(start_date=start, end_date=end)
    except PydValidationError as e:
        # Convert model-level validation into our 400
        msg = "; ".join(err.get("msg", "Invalid date range") for err in e.errors())
        raise ValidationException(msg)
    validate_date_range(rng)
    data: Dict[str, List[ReturnData]] = await stocks.get_returns_async(rng)
    return StockReturns(root=data)

@app.get("/stats", response_model=Dict[str, StockStatistics])
async def get_stats(
    start: date = Query(..., description="YYYY-MM-DD"),
    end: date = Query(..., description="YYYY-MM-DD"),
) -> Dict[str, StockStatistics]:
    try:
        rng = DateRange(start_date=start, end_date=end)
    except PydValidationError as e:
        msg = "; ".join(err.get("msg", "Invalid date range") for err in e.errors())
        raise ValidationException(msg)
    validate_date_range(rng)
    data = await stocks.get_returns_async(rng)
    return stocks.calculate_statistics(data)

@app.get("/cache/status")
def cache_status() -> Dict[str, object]:
    stats = cache.stats()
    return stats
