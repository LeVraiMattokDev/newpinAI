import "server-only";
import { AppError } from "./errors";

/**
 * In-process sliding-window rate limiter. Sufficient for a single Node instance;
 * swap for a Redis implementation (same interface) before running several instances.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number) {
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
