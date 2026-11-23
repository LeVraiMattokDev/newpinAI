import "server-only";
import { AppError } from "./errors";

/**
 * In-process sliding-window rate limiter. Sufficient for a single Node instance;
 * swap for a Redis implementation (same interface) before running several instances.
 */
const buckets = new Map<string, number[]>();

// Development/test servers are exercised by automated suites; production limits are exact.
const multiplier = process.env.NODE_ENV === "production" ? 1 : 50;

export function rateLimit(key: string, baseLimit: number, windowMs: number) {
  const limit = baseLimit * multiplier;
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    const retryAfter = Math.ceil((windowMs - (now - hits[0]!)) / 1000);
    throw new AppError("rate_limited", "Too many requests. Please slow down.", 429, { retryAfter });
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 50_000) {
    for (const [k, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(k);
  }
}
