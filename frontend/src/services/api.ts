import type { StockReturns, StockStats } from "../types";

// the backend is not running on port 3000, 
// this is to check if the .env value has been obtained or not
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

export class ApiError extends Error {
  public status: number;
  public detail?: string;

  constructor(message: string, status: number, detail?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    // Fix prototype chain (required in some transpiled targets)
    Object.setPrototypeOf(this, new.target.prototype);
    if ((Error as any).captureStackTrace) {
      (Error as any).captureStackTrace(this, ApiError);
    }
  }
}

// Retry configuration
const RETRY_ATTEMPTS = 3 as const;
const RETRY_DELAY_MS = 1000 as const; // base delay

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Try to parse JSON, tolerate empty bodies and wrong content types */
async function safeJson<T = unknown>(resp: Response): Promise<T | undefined> {
  const text = await resp.text().catch(() => "");
  if (!text) return undefined as unknown as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined as unknown as T;
  }
}

/** Exponential backoff with jitter: base * 2^i + random(0..250) */
const backoff = (attemptIndex: number) =>
  RETRY_DELAY_MS * Math.pow(2, attemptIndex) + Math.floor(Math.random() * 250);

/** Generic fetch with retry + JSON parsing */
async function fetchWithRetry<T>(
  url: string,
  options: RequestInit = {},
  attempts = RETRY_ATTEMPTS,
): Promise<T> {
  for (let i = 0; i < attempts; i++) {
    try {
      const resp = await fetch(url, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers ?? {}),
        },
      });

      // Handle no-content
      if (resp.status === 204) {
        return undefined as unknown as T;
      }

      if (!resp.ok) {
        const errorData = await safeJson<{ detail?: string }>(resp);
        const detail = errorData?.detail;

        // Client errors: don't retry
        if (resp.status >= 400 && resp.status < 500) {
          throw new ApiError(
            detail || `Request failed with status ${resp.status}`,
            resp.status,
            detail,
          );
        }

        // Server errors: last attempt throws
        if (i === attempts - 1) {
          throw new ApiError(
            detail || "Server error. Please try again later.",
            resp.status,
            detail,
          );
        }
      } else {
        // Try parse JSON even if content-type is wrong
        const data = await safeJson<T>(resp);
        // If parsing failed but response claimed success, still return undefined/null?
        // Prefer throwing to surface backend issues:
        if (typeof data === "undefined") {
          throw new ApiError(
            "Invalid or empty JSON response",
            resp.status || 0,
          );
        }
        return data;
      }
    } catch (err) {
      // Network or parsing error
      if (i === attempts - 1) {
        if (err instanceof ApiError) throw err;
        const msg = err instanceof Error ? err.message : "Unknown error";
        throw new ApiError(
          "Network error. Please check your connection.",
          0,
          msg,
        );
      }
      // wait before retrying
      await delay(backoff(i));
      continue;
    }
  }
  // Should be unreachable
  throw new ApiError("Failed after multiple attempts", 0);
}

/**
 * Fetch stock returns for the given date range
 */
export async function fetchReturns(
  startDate: string,
  endDate: string,
  signal?: AbortSignal,
): Promise<StockReturns> {
  const params = new URLSearchParams({ start: startDate, end: endDate });
  const url = `${API_BASE_URL}/returns?${params}`;

  try {
    const data = await fetchWithRetry<StockReturns>(url, { signal });
    if (!data || typeof data !== "object") {
      throw new ApiError("Invalid response format", 0);
    }
    return data;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error fetching returns:", error);
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      "Failed to fetch stock returns",
      0,
      error instanceof Error ? error.message : "Unknown error",
    );
  }
}

/**
 * Fetch statistics for the given date range
 */
export async function fetchStatistics(
  startDate: string,
  endDate: string,
  signal?: AbortSignal,
): Promise<StockStats> {
  const params = new URLSearchParams({ start: startDate, end: endDate });
  const url = `${API_BASE_URL}/stats?${params}`;

  try {
    const data = await fetchWithRetry<StockStats>(url, { signal });
    if (!data || typeof data !== "object") {
      throw new ApiError("Invalid response format", 0);
    }
    return data;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error fetching statistics:", error);
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      "Failed to fetch statistics",
      0,
      error instanceof Error ? error.message : "Unknown error",
    );
  }
}

/**
 * Health check for the API
 * Note: AbortSignal.timeout may not exist in all runtimes; we guard it.
 */
export async function checkHealth(): Promise<boolean> {
  try {
    const controller =
      typeof AbortController !== "undefined"
        ? new AbortController()
        : undefined;

    // Prefer AbortSignal.timeout if available
    const timeoutMs = 5000;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (controller) {
      if ((AbortSignal as any)?.timeout) {
        // TS may not know this method in older DTs
        (controller as any).signal = (AbortSignal as any).timeout(timeoutMs);
      } else {
        timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      }
    }

    const resp = await fetch(`${API_BASE_URL}/health`, {
      method: "GET",
      signal: controller?.signal,
    });

    if (timeoutId) clearTimeout(timeoutId);
    return resp.ok;
  } catch {
    return false;
  }
}

/** Cache status response shape */
export interface CacheStatus {
  size: number;
  max_size: number;
  ttl_seconds: number;
  hits: number;
  misses: number;
  hit_rate: number;
}

/**
 * Get cache status
 */
export async function getCacheStatus(): Promise<CacheStatus> {
  const url = `${API_BASE_URL}/cache/status`;
  try {
    return await fetchWithRetry<CacheStatus>(url);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error fetching cache status:", error);
    throw new ApiError(
      "Failed to fetch cache status",
      0,
      error instanceof Error ? error.message : "Unknown error",
    );
  }
}

/**
 * Clear the cache (admin function)
 */
export async function clearCache(): Promise<void> {
  const url = `${API_BASE_URL}/cache/clear`;
  try {
    await fetchWithRetry<void>(url, { method: "POST" });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error clearing cache:", error);
    throw new ApiError(
      "Failed to clear cache",
      0,
      error instanceof Error ? error.message : "Unknown error",
    );
  }
}
