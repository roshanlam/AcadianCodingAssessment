import React, { useState, useEffect, useCallback } from "react";
import { format, subDays } from "date-fns";
import { AlertCircle, TrendingUp, RefreshCw } from "lucide-react";
import DateRangePicker from "./components/DateRangePicker";
import StockGrid from "./components/StockGrid";
import SummaryTable from "./components/SummaryTable";
import ErrorBoundary from "./components/ErrorBoundary";
import LoadingSpinner from "./components/LoadingSpinner";
import { fetchReturns, fetchStatistics } from "./services/api";
import type { StockReturns, StockStats, DateRange } from "./types";
import "./App.css";

const App: React.FC = () => {
  const [dateRange, setDateRange] = useState<DateRange>({
    start: format(subDays(new Date(), 30), "yyyy-MM-dd"),
    end: format(new Date(), "yyyy-MM-dd"),
  });

  const [stockData, setStockData] = useState<StockReturns>({});
  const [statistics, setStatistics] = useState<StockStats>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [returnsData, statsData] = await Promise.all([
          fetchReturns(dateRange.start, dateRange.end, signal),
          fetchStatistics(dateRange.start, dateRange.end, signal),
        ]);
        setStockData(returnsData);
        setStatistics(statsData);
        setLastUpdated(new Date());
      } catch (err) {
        if ((err as any)?.name === "AbortError") return;
        const errorMessage =
          err instanceof Error ? err.message : "Failed to fetch data";
        setError(errorMessage);
        // eslint-disable-next-line no-console
        console.error("Error fetching data:", err);
      } finally {
        setLoading(false);
      }
    },
    [dateRange],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchData(controller.signal);
    return () => controller.abort();
  }, [fetchData]);

  return (
    <ErrorBoundary>
      <div className="app">
        <header className="app-header">
          <div className="header-content">
            <div className="header-title">
              <TrendingUp size={32} className="header-icon" />
              <h1>MAG7 Interactive Return Viewer</h1>
            </div>
            <div className="header-subtitle">
              Track daily returns for Microsoft, Apple, Google, Amazon, NVIDIA,
              Meta, and Tesla
            </div>
          </div>
        </header>

        <main className="app-main" id="main">
          <div className="controls-section sticky-controls">
            <DateRangePicker
              dateRange={dateRange}
              onChange={setDateRange}
              disabled={loading}
            />

            <button
              className="refresh-button"
              onClick={() => fetchData()}
              disabled={loading}
              aria-label="Refresh data"
            >
              <RefreshCw size={18} className={loading ? "spin" : ""} />
              {loading ? "Loading..." : "Refresh"}
            </button>

            {lastUpdated && (
              <div className="last-updated">
                Last updated: {format(lastUpdated, "HH:mm:ss")}
              </div>
            )}
          </div>

          {error && (
            <div className="error-banner" role="alert">
              <AlertCircle size={20} />
              <span>{error}</span>
              <button onClick={() => fetchData()} className="retry-button">
                Retry
              </button>
            </div>
          )}

          {loading && <LoadingSpinner />}

          {!loading && !error && Object.keys(stockData).length > 0 && (
            <>
              <section className="grid-section">
                <h2 className="section-title">Daily Returns</h2>
                <StockGrid data={stockData} statistics={statistics} />
              </section>

              <section className="summary-section">
                <h2 className="section-title">Performance Summary</h2>
                <SummaryTable statistics={statistics} />
              </section>
            </>
          )}

          {!loading && !error && Object.keys(stockData).length === 0 && (
            <div className="no-data">
              <AlertCircle size={48} />
              <p>No data available for the selected date range.</p>
              <p>
                Try selecting a different date range or refreshing the data.
              </p>
            </div>
          )}
        </main>

        <footer className="app-footer">
          <p>© 2025 MAG7 Return Viewer | Data provided by Yahoo Finance</p>
        </footer>
      </div>
    </ErrorBoundary>
  );
};

export default App;
