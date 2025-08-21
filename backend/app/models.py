"""Data Models - Pydantic v2 models and RootModel"""
import datetime as dt
from typing import Dict, List, Optional
from pydantic import BaseModel, Field, RootModel, field_validator, ConfigDict

class DateRange(BaseModel):
    """Model for date range validation"""
    start_date: dt.date = Field(..., description="Start date for data range")
    end_date: dt.date = Field(..., description="End date for data range")

    @field_validator("end_date")
    @classmethod
    def validate_date_order(cls, v: dt.date, info) -> dt.date:
        start = info.data.get("start_date")
        if isinstance(start, dt.date) and v < start:
            raise ValueError("End date must be after or equal to start date")
        return v

    @field_validator("end_date")
    @classmethod
    def validate_not_future(cls, v: dt.date) -> dt.date:
        if v > dt.date.today():
            raise ValueError("End date cannot be in the future")
        return v

class ReturnData(BaseModel):
    """Model for individual return data point"""
    date: dt.date = Field(..., description="Date of the return")
    return_value: float = Field(..., alias="return", description="Daily return as decimal (e.g., 0.01 for 1%)")
    close_price: Optional[float] = Field(None, description="Closing price for reference")

    model_config = ConfigDict(populate_by_name=True)

class StockReturns(RootModel[Dict[str, List[ReturnData]]]):
    """RootModel wrapper for stock returns response"""
    # Convenience accessor
    def as_dict(self) -> Dict[str, List[ReturnData]]:
        return self.root

class StockStatistics(BaseModel):
    """Model for stock statistics"""
    symbol: str = Field(..., description="Stock ticker symbol")
    min_return: float = Field(..., description="Minimum daily return (%)")
    max_return: float = Field(..., description="Maximum daily return (%)")
    mean_return: float = Field(..., description="Average daily return (%)")
    std_dev: float = Field(..., description="Standard deviation of returns (%)")
    sharpe_ratio: float = Field(..., description="Annualized Sharpe ratio")
    total_return: float = Field(..., description="Total return over period (%)")
    trading_days: int = Field(..., description="Number of trading days in period")

class ErrorResponse(BaseModel):
    """Model for error responses"""
    error: str = Field(..., description="Error message")
    detail: Optional[dict] = Field(None, description="Detailed error information")
    timestamp: dt.datetime = Field(default_factory=dt.datetime.now, description="Error timestamp")
