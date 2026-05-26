/**
 * Client-side rate-limit hint observer.
 *
 * Reads `X-RateLimit-Remaining` / `X-RateLimit-Reset` style headers and
 * surfaces a `RateLimitHint` so callers can throttle preemptively. This is
 * advisory only; server enforcement is authoritative.
 */
export interface RateLimitHint {
  limit: number | undefined;
  remaining: number | undefined;
  resetAtSec: number | undefined;
  resource: string | undefined;
}

export function parseRateLimit(headers: Headers): RateLimitHint {
  const num = (s: string | null): number | undefined => {
    if (s == null) return undefined;
    const n = Number(s);
    return Number.isFinite(n) ? n : undefined;
  };
  return {
    limit: num(headers.get("x-ratelimit-limit")),
    remaining: num(headers.get("x-ratelimit-remaining")),
    resetAtSec: num(headers.get("x-ratelimit-reset")),
    resource: headers.get("x-ratelimit-resource") ?? undefined,
  };
}
