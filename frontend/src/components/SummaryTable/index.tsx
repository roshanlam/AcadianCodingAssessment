import React, { useCallback, useMemo, useState } from "react";
import {
  ArrowUpDown,
  TrendingUp,
  TrendingDown,
  Award,
  AlertTriangle,
} from "lucide-react";
import { type StockStats, type SummaryRow, STOCK_NAMES } from "../../types";
import "./SummaryTable.css";

interface SummaryTableProps {
  statistics: StockStats | null | undefined;
  defaultSortField?: SortField;
  defaultSortDirection?: "asc" | "desc";
  emptyMessage?: string;
}

type SortField =
  | "symbol"
  | "totalReturn"
  | "meanReturn"
  | "volatility"
  | "sharpeRatio";

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

const coercePct = (v: unknown, fallback = 0) =>
  Number.isFinite(Number(v)) ? Number(v) : fallback;

const SummaryTable: React.FC<SummaryTableProps> = ({
  statistics,
  defaultSortField = "totalReturn",
  defaultSortDirection = "desc",
  emptyMessage = "No statistics available for the selected range.",
}) => {
  const [sortField, setSortField] = useState<SortField>(defaultSortField);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">(
    defaultSortDirection,
  );

  const rows = useMemo<SummaryRow[]>(() => {
    if (!statistics || typeof statistics !== "object") return [];
    return Object.entries(statistics).map(([symbol, stats]) => {
      const totalReturn = coercePct(stats?.total_return);
      const meanReturn = coercePct(stats?.mean_return);
      const volatility = Math.abs(coercePct(stats?.std_dev));
      const sharpeRatio = coercePct(stats?.sharpe_ratio);
      const minReturn = coercePct(stats?.min_return);
      const maxReturn = coercePct(stats?.max_return);
      const tradingDays = Math.max(
        0,
        Math.trunc(coercePct(stats?.trading_days)),
      );

      return {
        symbol,
        companyName:
          STOCK_NAMES?.[symbol as keyof typeof STOCK_NAMES] ?? symbol,
        totalReturn,
        meanReturn,
        volatility,
        sharpeRatio,
        minReturn,
        maxReturn,
        tradingDays,
      };
    });
  }, [statistics]);

  const sortedRows = useMemo(() => {
    const dir = sortDirection === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = a[sortField];
      const bv = b[sortField];

      if (typeof av === "string" || typeof bv === "string") {
        return dir * collator.compare(String(av), String(bv));
      }
      const aNum = Number.isFinite(av as number)
        ? (av as number)
        : Number.NEGATIVE_INFINITY;
      const bNum = Number.isFinite(bv as number)
        ? (bv as number)
        : Number.NEGATIVE_INFINITY;
      if (aNum === bNum) return collator.compare(a.symbol, b.symbol);
      return dir * (aNum - bNum);
    });
  }, [rows, sortField, sortDirection]);

  const portfolioMetrics = useMemo(() => {
    const valid = rows.filter((r) => r.tradingDays > 0);
    if (!valid.length) return null;

    const avg = (f: (r: SummaryRow) => number) =>
      valid.reduce((s, r) => s + f(r), 0) / valid.length;

    const avgTotalReturn = avg((r) => r.totalReturn);
    const avgVolatility = avg((r) => r.volatility);
    const avgSharpe = avg((r) => r.sharpeRatio);

    const bestPerformer = valid.reduce((best, cur) =>
      cur.totalReturn > best.totalReturn ? cur : best,
    );
    const worstPerformer = valid.reduce((worst, cur) =>
      cur.totalReturn < worst.totalReturn ? cur : worst,
    );

    return {
      avgTotalReturn,
      avgVolatility,
      avgSharpe,
      bestPerformer,
      worstPerformer,
    };
  }, [rows]);

  const handleSort = useCallback(
    (field: SortField) => {
      setSortDirection((prev) =>
        field === sortField ? (prev === "asc" ? "desc" : "asc") : "desc",
      );
      setSortField(field);
    },
    [sortField],
  );

  const formatPercent = (
    value: number,
    showSign = true,
    fractionDigits = 2,
  ) => {
    if (!Number.isFinite(value)) return "—";
    const n = value.toFixed(fractionDigits);
    return showSign ? (value >= 0 ? `+${n}%` : `${n}%`) : `${n}%`;
  };

  const getPerformanceClass = (value: number) => {
    if (!Number.isFinite(value)) return "neutral";
    if (value > 2) return "excellent";
    if (value > 0) return "good";
    if (value > -2) return "neutral";
    return "poor";
  };

  const getRiskBadge = (volatility: number) => {
    if (!Number.isFinite(volatility))
      return { level: "—", className: "risk-unknown" };
    if (volatility < 1) return { level: "Low", className: "low-risk" };
    if (volatility < 2) return { level: "Medium", className: "medium-risk" };
    return { level: "High", className: "high-risk" };
  };

  return (
    <div
      className="summaryTable__container"
      role="region"
      aria-label="Portfolio summary table"
    >
      {portfolioMetrics && (
        <div className="portfolioSummary" aria-live="polite">
          <div className="summaryCard" title="Portfolio Average Return">
            <div className="cardIcon">
              <TrendingUp size={22} aria-hidden />
            </div>
            <div className="cardContent">
              <h4>Avg Return</h4>
              <p
                className={`metric ${getPerformanceClass(portfolioMetrics.avgTotalReturn)}`}
              >
                {formatPercent(portfolioMetrics.avgTotalReturn)}
              </p>
            </div>
          </div>

          <div className="summaryCard" title="Average Volatility">
            <div className="cardIcon">
              <AlertTriangle size={22} aria-hidden />
            </div>
            <div className="cardContent">
              <h4>Avg Volatility</h4>
              <p className="metric">
                {formatPercent(portfolioMetrics.avgVolatility, false)}
              </p>
            </div>
          </div>

          <div className="summaryCard" title="Best Performer">
            <div className="cardIcon">
              <Award size={22} aria-hidden />
            </div>
            <div className="cardContent">
              <h4>Best</h4>
              <p className="metric positive">
                {portfolioMetrics.bestPerformer.symbol}
                <span className="subMetric">
                  ({formatPercent(portfolioMetrics.bestPerformer.totalReturn)})
                </span>
              </p>
            </div>
          </div>

          <div className="summaryCard" title="Worst Performer">
            <div className="cardIcon">
              <TrendingDown size={22} aria-hidden />
            </div>
            <div className="cardContent">
              <h4>Worst</h4>
              <p className="metric negative">
                {portfolioMetrics.worstPerformer.symbol}
                <span className="subMetric">
                  ({formatPercent(portfolioMetrics.worstPerformer.totalReturn)})
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="tableWrapper">
        {sortedRows.length === 0 ? (
          <div className="emptyState" role="status">
            {emptyMessage}
          </div>
        ) : (
          <table className="summaryTable">
            <caption className="sr-only">
              Performance summary by stock for the selected date range
            </caption>
            <thead>
              <tr>
                {(
                  [
                    { key: "symbol", label: "Stock" },
                    { key: "totalReturn", label: "Total Return" },
                    { key: "meanReturn", label: "Avg Daily" },
                    { key: "volatility", label: "Volatility" },
                    { key: "sharpeRatio", label: "Sharpe Ratio" },
                  ] as const
                ).map(({ key, label }) => (
                  <th key={key} scope="col">
                    <button
                      type="button"
                      className="sortHeader"
                      aria-sort={
                        sortField === key
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      onClick={() => handleSort(key)}
                    >
                      <span>{label}</span>
                      <ArrowUpDown size={14} aria-hidden />
                    </button>
                  </th>
                ))}
                <th scope="col">Range</th>
                <th scope="col">Risk</th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((row) => {
                const risk = getRiskBadge(row.volatility);
                return (
                  <tr key={row.symbol}>
                    <th scope="row" className="stockCell" data-label="Stock">
                      <div className="stockInfo">
                        <span className="stockSymbol" title={row.companyName}>
                          {row.symbol}
                        </span>
                        <span className="companyName">{row.companyName}</span>
                      </div>
                    </th>
                    <td
                      className={`numCell ${getPerformanceClass(row.totalReturn)}`}
                      data-label="Total Return"
                    >
                      {formatPercent(row.totalReturn)}
                    </td>
                    <td
                      className={`numCell ${row.meanReturn >= 0 ? "positive" : "negative"}`}
                      data-label="Avg Daily"
                    >
                      {formatPercent(row.meanReturn)}
                    </td>
                    <td className="numCell" data-label="Volatility">
                      {formatPercent(row.volatility, false, 3)}
                    </td>
                    <td className="numCell" data-label="Sharpe Ratio">
                      {Number.isFinite(row.sharpeRatio)
                        ? row.sharpeRatio.toFixed(3)
                        : "—"}
                    </td>
                    <td className="rangeCell" data-label="Range">
                      <span className="rangeValues">
                        <span className="negative">
                          {formatPercent(row.minReturn, false, 2)}
                        </span>
                        <span className="separator">to</span>
                        <span className="positive">
                          +{Math.abs(row.maxReturn).toFixed(2)}%
                        </span>
                      </span>
                    </td>
                    <td data-label="Risk">
                      <span className={`riskBadge ${risk.className}`}>
                        {risk.level}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default React.memo(SummaryTable);
