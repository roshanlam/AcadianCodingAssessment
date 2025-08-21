/**
 * Type definitions for MAG7 Return Viewer
 */

// Date range for queries
export interface DateRange {
  start: string; // YYYY-MM-DD format
  end: string; // YYYY-MM-DD format
}

// Individual return data point
export interface ReturnData {
  date: string; // ISO date string
  return: number; // Decimal return (e.g., 0.01 for 1%)
  close_price?: number; // Optional closing price
}

// Stock returns mapped by symbol
export interface StockReturns {
  [symbol: string]: ReturnData[];
}

// Statistics for a single stock
export interface StockStatistic {
  symbol: string;
  min_return: number; // Percentage
  max_return: number; // Percentage
  mean_return: number; // Percentage
  std_dev: number; // Percentage
  sharpe_ratio: number; // Annualized
  total_return: number; // Percentage
  trading_days: number;
}

// Statistics mapped by symbol
export interface StockStats {
  [symbol: string]: StockStatistic;
}

// Error response from API
export interface ErrorResponse {
  error: string;
  detail?: string;
  timestamp: string;
}

// Cache status
export interface CacheStatus {
  size: number;
  max_size: number;
  ttl_seconds: number;
  hits: number;
  misses: number;
  hit_rate: number;
}

// Chart data point
export interface ChartDataPoint {
  date: string;
  return: number;
  close?: number;
}

// Summary row for the performance table
export interface SummaryRow {
  symbol: string;
  companyName: string;
  totalReturn: number;
  meanReturn: number;
  volatility: number;
  sharpeRatio: number;
  minReturn: number;
  maxReturn: number;
  tradingDays: number;
}

// Application state
export interface AppState {
  dateRange: DateRange;
  stockData: StockReturns;
  statistics: StockStats;
  loading: boolean;
  error: string | null;
  lastUpdated: Date | null;
}

// Chart configuration
export interface ChartConfig {
  showGrid: boolean;
  showBrush: boolean;
  showTooltip: boolean;
  animationDuration: number;
  colors: Record<string, string>;
}

// Filter options for the grid
export interface FilterOptions {
  showPositiveOnly: boolean;
  showNegativeOnly: boolean;
  minVolatility?: number;
  maxVolatility?: number;
  sortBy: "symbol" | "return" | "volatility" | "sharpe";
  sortDirection: "asc" | "desc";
}

// Type guards
export function isReturnData(obj: any): obj is ReturnData {
  return (
    typeof obj === "object" &&
    obj !== null &&
    typeof obj.date === "string" &&
    typeof obj.return === "number"
  );
}

export function isStockReturns(obj: any): obj is StockReturns {
  if (typeof obj !== "object" || obj === null) {
    return false;
  }
  return Object.values(obj).every(
    (value) => Array.isArray(value) && value.every(isReturnData),
  );
}

export function isErrorResponse(obj: any): obj is ErrorResponse {
  return (
    typeof obj === "object" && obj !== null && typeof obj.error === "string"
  );
}

// Utility types
export type StockSymbol =
  | "MSFT"
  | "AAPL"
  | "GOOGL"
  | "AMZN"
  | "NVDA"
  | "META"
  | "TSLA";

export type TimeRange = "1W" | "1M" | "3M" | "6M" | "1Y" | "YTD" | "Custom";

// Constants
export const MAG7_SYMBOLS: readonly StockSymbol[] = [
  "MSFT",
  "AAPL",
  "GOOGL",
  "AMZN",
  "NVDA",
  "META",
  "TSLA",
] as const;

export const STOCK_NAMES: Record<StockSymbol, string> = {
  MSFT: "Microsoft",
  AAPL: "Apple",
  GOOGL: "Google",
  AMZN: "Amazon",
  NVDA: "NVIDIA",
  META: "Meta",
  TSLA: "Tesla",
} as const;
