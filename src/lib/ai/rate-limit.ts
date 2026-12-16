type RateLimiterOptions = {
  limit: number;
  windowMs: number;
  /** Injected clock for tests. */
  now?: () => number;
  /** Sweep idle keys once this many are tracked. */
  maxKeys?: number;
};

export type RateLimitVerdict = { allowed: true } | { allowed: false; retryAfterSec: number };

/**
 * In-memory sliding-window limiter. Per server instance only (a serverless deploy may run several), which is
 * enough to stop one client draining the shared free-tier Gemini quota from a single instance.
 */
export function createRateLimiter({ limit, windowMs, now = Date.now, maxKeys = 10_000 }: RateLimiterOptions) {
  const hits = new Map<string, number[]>();

  const sweep = (t: number) => {
    for (const [key, times] of hits) if (times.every((x) => x <= t - windowMs)) hits.delete(key);
  };

  return {
    check(key: string): RateLimitVerdict {
      const t = now();
      if (hits.size >= maxKeys) sweep(t);
      const recent = (hits.get(key) ?? []).filter((x) => x > t - windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return { allowed: false, retryAfterSec: Math.ceil((recent[0] + windowMs - t) / 1000) };
      }
      recent.push(t);
      hits.set(key, recent);
      return { allowed: true };
    },
    size: () => hits.size,
  };
}

/** Best-effort client IP: the platform-set first `x-forwarded-for` entry, else `x-real-ip`. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
