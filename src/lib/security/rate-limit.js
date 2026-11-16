// Fixed-window in-memory rate limiter.
//
// This protects a single server instance from bursts (widget scraping, auth
// hammering, refresh spam). In a multi-instance or serverless deployment the
// counters are per instance; swap `createRateLimiter` for a shared store
// (Redis, Postgres) if stricter global limits are needed. See docs/SECURITY.md.

export function createRateLimiter({ limit, windowMs, maxKeys = 10_000 }) {
  const hits = new Map();

  return function check(key, now = Date.now()) {
    let entry = hits.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
      if (hits.size > maxKeys) {
        for (const [k, v] of hits) {
          if (now >= v.resetAt) hits.delete(k);
        }
        // Still too large: drop the oldest entries.
        while (hits.size > maxKeys) hits.delete(hits.keys().next().value);
      }
    }
    entry.count += 1;
    const allowed = entry.count <= limit;
    return {
      allowed,
      remaining: Math.max(0, limit - entry.count),
      retryAfterSeconds: allowed ? 0 : Math.ceil((entry.resetAt - now) / 1000),
    };
  };
}

/** Best-effort client identifier from proxy headers. */
export function clientKeyFromHeaders(headers) {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return headers.get("x-real-ip") ?? "unknown";
}

export const limiters = {
  widget: createRateLimiter({ limit: 120, windowMs: 60_000 }),
  auth: createRateLimiter({ limit: 20, windowMs: 60_000 }),
  refresh: createRateLimiter({ limit: 6, windowMs: 10 * 60_000 }),
  interaction: createRateLimiter({ limit: 40, windowMs: 60_000 }),
  cron: createRateLimiter({ limit: 10, windowMs: 60_000 }),
};
