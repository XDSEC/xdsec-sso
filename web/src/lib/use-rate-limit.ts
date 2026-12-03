import { useCallback, useEffect, useState } from "react";
import { ApiClientError } from "@/api/client";

/**
 * 统一处理 429 rate_limited 响应的 Retry-After 秒级倒计时禁用状态
 */
export function useRateLimitCountdown() {
  const [retryAfter, setRetryAfter] = useState(0);

  useEffect(() => {
    if (retryAfter <= 0) return;
    const timer = window.setInterval(() => {
      setRetryAfter((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAfter]);

  const captureRateLimit = useCallback((error: unknown): boolean => {
    if (error instanceof ApiClientError && error.code === "rate_limited") {
      const seconds = Math.max(1, error.retryAfterSeconds ?? 15);
      setRetryAfter(seconds);
      return true;
    }
    return false;
  }, []);

  return {
    retryAfter,
    isRateLimited: retryAfter > 0,
    captureRateLimit,
  };
}
