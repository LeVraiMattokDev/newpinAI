import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { env } from "@/server/env";
import { AppError } from "./errors";
import { log } from "./logger";

/** Reject cross-site state-changing requests (CSRF defence for route handlers). */
export function assertSameOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin) throw new AppError("forbidden", "Missing Origin header.");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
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

export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError("invalid_input", "Request body must be JSON.");
  }
  return schema.parse(body);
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
    return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  }
  return "direct";
}
