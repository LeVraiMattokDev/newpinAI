import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { env } from "@/server/env";
import { AppError } from "./errors";
import { log } from "./logger";
import { rateLimit } from "./rate-limit";

/** Reject cross-site state-changing requests (CSRF defence for route handlers). */
export function assertSameOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin) throw new AppError("forbidden", "Missing Origin header.");
  // Forwarded host is only meaningful (and only trusted) behind our own reverse proxy.
  const host = (process.env.TRUST_PROXY === "true" ? req.headers.get("x-forwarded-host") : null) ?? req.headers.get("host");
  const allowed = new Set<string>([new URL(env.APP_URL).origin]);
  for (const o of env.TRUSTED_ORIGINS?.split(",") ?? []) if (o.trim()) allowed.add(o.trim());
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new AppError("forbidden", "Invalid Origin header.");
  }
  if (allowed.has(origin) || (host && originHost === host)) return;
  throw new AppError("forbidden", "Cross-origin request rejected.");
}

/** Largest JSON body accepted by any route (chat messages are capped at 100k characters). */
const MAX_BODY_BYTES = 512 * 1024;

export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) throw new AppError("invalid_input", "Request body is too large.", 413);
  let body: unknown;
  try {
    const text = await readLimited(req, MAX_BODY_BYTES);
    body = JSON.parse(text);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError("invalid_input", "Request body must be JSON.");
  }
  return schema.parse(body);
}

async function readLimited(req: Request, limit: number): Promise<string> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      throw new AppError("invalid_input", "Request body is too large.", 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function errorResponse(err: unknown) {
  if (err instanceof AppError) {
    const headers: Record<string, string> = {};
    if (typeof err.details?.retryAfter === "number") headers["Retry-After"] = String(err.details.retryAfter);
    return NextResponse.json({ error: { code: err.code, message: err.message, details: err.details } }, { status: err.status, headers });
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: "Invalid input.", details: { issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) } } },
      { status: 422 },
    );
  }
  log.error("unhandled_error", { error: err });
  return NextResponse.json({ error: { code: "internal", message: "Something went wrong on our side." } }, { status: 500 });
}

/** Wrap a route handler with origin check and uniform error handling. */
export function handler<Ctx>(fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/**
 * Client IP for rate limiting. Forwarded headers are only trusted behind a proxy
 * (TRUST_PROXY=true); otherwise a client could spoof them to dodge limits.
 */
export function clientIp(req: Request): string {
  if (process.env.TRUST_PROXY === "true") {
    // Use the entry appended by our own proxy (right-most), not the client-controlled left-most one.
    const parts = req.headers.get("x-forwarded-for")?.split(",").map((p) => p.trim()).filter(Boolean) ?? [];
    return parts.at(-1) || req.headers.get("x-real-ip") || "unknown";
  }
  return "direct";
}

/**
 * Per-IP rate limit. Without a trusted proxy every client shares the "direct"
 * bucket, so the limit is widened to avoid locking everyone out; per-account
 * limits (e.g. per email on sign-in) remain the primary brute-force defence.
 */
export function ipRateLimit(req: Request, name: string, limit: number, windowMs: number) {
  const ip = clientIp(req);
  rateLimit(`${name}:${ip}`, ip === "direct" ? limit * 10 : limit, windowMs);
}
