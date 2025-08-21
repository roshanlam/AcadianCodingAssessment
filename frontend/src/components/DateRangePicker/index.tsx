import React, { useState, useCallback, useMemo } from "react";
import { Calendar } from "lucide-react";
import {
  format,
  subDays,
  subMonths,
  startOfYear,
  isValid,
  parseISO,
} from "date-fns";
import type { DateRange, TimeRange } from "../../types";
import "./DateRangePicker.css";

interface DateRangePickerProps {
  dateRange: DateRange;
  onChange: (range: DateRange) => void;
  disabled?: boolean;
  minDays?: number; // default 1
  maxDays?: number; // default 730
}

const safeISO = (d: Date) => format(d, "yyyy-MM-dd");

const DateRangePicker: React.FC<DateRangePickerProps> = ({
  dateRange,
  onChange,
  disabled = false,
  minDays = 1,
  maxDays = 730,
}) => {
  const [customStart, setCustomStart] = useState(dateRange.start);
  const [customEnd, setCustomEnd] = useState(dateRange.end);
  const [showCustom, setShowCustom] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const todayIso = useMemo(() => safeISO(new Date()), []);

  const handlePresetRange = useCallback(
    (range: TimeRange) => {
      const today = new Date();
      let start: Date = today;

      switch (range) {
        case "1W":
          start = subDays(today, 7);
          break;
        case "1M":
          start = subMonths(today, 1);
          break;
        case "3M":
          start = subMonths(today, 3);
          break;
        case "6M":
          start = subMonths(today, 6);
          break;
        case "1Y":
          start = subMonths(today, 12);
          break;
        case "YTD":
          start = startOfYear(today);
          break;
        default:
          return;
      }

      const newRange: DateRange = {
        start: safeISO(start),
        end: safeISO(today),
      };
      onChange(newRange);
      setShowCustom(false);
      setError(null);
      setCustomStart(newRange.start);
      setCustomEnd(newRange.end);
    },
    [onChange],
  );

  const validate = useCallback(
    (startStr: string, endStr: string): string | null => {
      const startDate = parseISO(startStr);
      const endDate = parseISO(endStr);
      const today = new Date();

      if (!isValid(startDate) || !isValid(endDate))
        return "Please enter valid dates.";
      if (startDate > endDate) return "Start date must be before end date.";
      if (endDate > today) return "End date cannot be in the future.";

      const days = Math.floor((+endDate - +startDate) / (1000 * 60 * 60 * 24));
      if (days < minDays)
        return `Date range must be at least ${minDays} day(s).`;
      if (days > maxDays) return `Date range cannot exceed ${maxDays} days.`;
      return null;
    },
    [minDays, maxDays],
  );

  const handleCustomApply = useCallback(() => {
    const err = validate(customStart, customEnd);
    if (err) {
      setError(err);
      return;
    }
    onChange({ start: customStart, end: customEnd });
    setShowCustom(false);
    setError(null);
  }, [customStart, customEnd, onChange, validate]);

  const formatDisplay = (iso: string) => {
    try {
      return format(parseISO(iso), "MMM dd, yyyy");
    } catch {
      return iso;
    }
  };

  return (
    <div className="datePicker" aria-label="Date range picker">
      <div className="dateDisplay" aria-live="polite">
        <Calendar size={18} aria-hidden />
        <span className="dateText">
          {formatDisplay(dateRange.start)} – {formatDisplay(dateRange.end)}
        </span>
      </div>

      <div className="presetButtons">
        {(["1W", "1M", "3M", "6M", "1Y", "YTD"] as TimeRange[]).map((p) => (
          <button
            key={p}
            type="button"
            className="presetButton"
            onClick={() => handlePresetRange(p)}
            disabled={disabled}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          className={`presetButton customButton ${showCustom ? "active" : ""}`}
          onClick={() => setShowCustom((s) => !s)}
          disabled={disabled}
          aria-expanded={showCustom}
          aria-controls="custom-range"
        >
          Custom
        </button>
      </div>

      {showCustom && (
        <div className="customRange" id="custom-range">
          <div className="customInputs">
            <label className="inputGroup">
              <span>Start</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setError(null);
                }}
                max={todayIso}
                disabled={disabled}
                aria-invalid={!!error}
                aria-describedby={error ? "date-error" : undefined}
              />
            </label>
            <label className="inputGroup">
              <span>End</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setError(null);
                }}
                max={todayIso}
                disabled={disabled}
                aria-invalid={!!error}
                aria-describedby={error ? "date-error" : undefined}
              />
            </label>
          </div>

          {error && (
            <div className="dateError" role="alert" id="date-error">
              {error}
            </div>
          )}

          <div className="customActions">
            <button
              className="applyButton"
              type="button"
              onClick={handleCustomApply}
              disabled={disabled}
            >
              Apply
            </button>
            <button
              className="cancelButton"
              type="button"
              onClick={() => {
                setShowCustom(false);
                setError(null);
                setCustomStart(dateRange.start);
                setCustomEnd(dateRange.end);
              }}
              disabled={disabled}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(DateRangePicker);
