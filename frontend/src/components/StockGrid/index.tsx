import React, { useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Brush,
} from "recharts";
import { format, parseISO, isValid } from "date-fns";
import { TrendingUp, TrendingDown, Activity } from "lucide-react";
import type { StockReturns, StockStats, ReturnData } from "../../types";
import "./StockGrid.css";

interface StockGridProps {
  data: StockReturns | null | undefined;
  statistics: StockStats | null | undefined;
  symbols?: string[];
}

interface StockCardProps {
  symbol: string;
  returns: ReturnData[];
  stats?: StockStats[string];
}

const STOCK_COLORS: Record<string, string> = {
  MSFT: "#00BCF2",
  AAPL: "#A3AAAE",
  GOOGL: "#4285F4",
  AMZN: "#FF9900",
  NVDA: "#76B900",
  META: "#0084FF",
  TSLA: "#CC0000",
};

const STOCK_NAMES: Record<string, string> = {
  MSFT: "Microsoft",
  AAPL: "Apple",
  GOOGL: "Google",
  AMZN: "Amazon",
  NVDA: "NVIDIA",
  META: "Meta",
  TSLA: "Tesla",
};

const toChartData = (returns: ReturnData[]) =>
  returns
    .filter((r) => r && typeof r.date === "string" && isValid(parseISO(r.date)))
    .map((r) => ({
      date: r.date,
      retPct: (Number(r.return) || 0) * 100,
      close: Number(r.close_price) || undefined,
    }));

const StockCard: React.FC<StockCardProps> = React.memo(
  ({ symbol, returns, stats }) => {
    const chartData = useMemo(() => toChartData(returns), [returns]);

    const trend = useMemo<"up" | "down" | "neutral">(() => {
      if (chartData.length < 2) return "neutral";
      const first = chartData[0]?.retPct ?? 0;
      const last = chartData[chartData.length - 1]?.retPct ?? 0;
      if (last === first) return "neutral";
      return last > first ? "up" : "down";
    }, [chartData]);

    const formatXAxis = (tick: string) => {
      try {
        return format(parseISO(tick), "MMM dd");
      } catch {
        return tick;
      }
    };
    const formatYAxis = (v: number) => `${(Number(v) || 0).toFixed(1)}%`;

    return (
      <div
        className="stockCard"
        role="group"
        aria-label={`${symbol} daily returns`}
      >
        <div className="cardHeader">
          <div className="cardTitle">
            <h3 aria-label="Ticker">{symbol}</h3>
            <span className="companyName">{STOCK_NAMES[symbol] ?? symbol}</span>
          </div>
          <div className="cardTrend" aria-label={`Trend ${trend}`}>
            {trend === "up" ? (
              <TrendingUp size={20} className="trendUp" aria-hidden />
            ) : trend === "down" ? (
              <TrendingDown size={20} className="trendDown" aria-hidden />
            ) : (
              <Activity size={20} className="trendNeutral" aria-hidden />
            )}
          </div>
        </div>

        <div className="chartContainer">
          <ResponsiveContainer width="100%" height={250}>
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="date"
                tickFormatter={formatXAxis}
                stroke="#6b7280"
                fontSize={12}
              />
              <YAxis
                tickFormatter={formatYAxis}
                stroke="#6b7280"
                fontSize={12}
                domain={["auto", "auto"]}
              />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb" }}
                formatter={(value: any, name: any) => {
                  if (name === "retPct") {
                    const v = Number(value) || 0;
                    return [`${v >= 0 ? "+" : ""}${v.toFixed(2)}%`, "Return"];
                  }
                  if (name === "close") {
                    const v = Number(value);
                    return [
                      Number.isFinite(v) ? `$${v.toFixed(2)}` : "—",
                      "Close",
                    ];
                  }
                  return [value, name];
                }}
                labelFormatter={(label) => {
                  try {
                    return format(parseISO(label), "MMM dd, yyyy");
                  } catch {
                    return label;
                  }
                }}
                itemSorter={(item) => (item.name === "retPct" ? 0 : 1)}
              />
              <ReferenceLine y={0} stroke="#9ca3af" strokeDasharray="3 3" />
              <Line
                type="monotone"
                dataKey="retPct"
                stroke={STOCK_COLORS[symbol] ?? "#0ea5e9"}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5 }}
                isAnimationActive
                animationDuration={400}
              />
              <Brush
                dataKey="date"
                height={28}
                stroke={STOCK_COLORS[symbol] ?? "#0ea5e9"}
                travellerWidth={8}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {stats && (
          <div className="cardStats">
            <div className="statItem">
              <span className="statLabel">Mean</span>
              <span
                className={`statValue ${stats.mean_return >= 0 ? "positive" : "negative"}`}
              >
                {stats.mean_return >= 0 ? "+" : ""}
                {stats.mean_return.toFixed(3)}%
              </span>
            </div>
            <div className="statItem">
              <span className="statLabel">Min</span>
              <span className="statValue negative">
                {stats.min_return.toFixed(3)}%
              </span>
            </div>
            <div className="statItem">
              <span className="statLabel">Max</span>
              <span className="statValue positive">
                +{stats.max_return.toFixed(3)}%
              </span>
            </div>
            <div className="statItem">
              <span className="statLabel">Vol</span>
              <span className="statValue">{stats.std_dev.toFixed(3)}%</span>
            </div>
          </div>
        )}
      </div>
    );
  },
);
StockCard.displayName = "StockCard";

const StockGrid: React.FC<StockGridProps> = ({ data, statistics, symbols }) => {
  const derivedSymbols = useMemo(() => {
    const fromData = data ? Object.keys(data) : [];
    if (symbols?.length) return symbols;
    if (fromData.length) return fromData;
    return ["MSFT", "AAPL", "GOOGL", "AMZN", "NVDA", "META", "TSLA"];
  }, [data, symbols]);

  if (!data || !statistics) {
    return <div className="stockGridEmpty">No data to display.</div>;
  }

  return (
    <div className="stockGrid">
      {derivedSymbols.map((symbol) => (
        <StockCard
          key={symbol}
          symbol={symbol}
          returns={data[symbol] ?? []}
          stats={statistics[symbol]}
        />
      ))}
    </div>
  );
};

export default React.memo(StockGrid);
