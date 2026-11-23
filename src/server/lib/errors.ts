/** Typed application errors mapped to HTTP responses in route handlers. */
export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message: string,
    public readonly status: number = statusFor(code),
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export type AppErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "invalid_input"
  | "rate_limited"
  | "no_subscription"
  | "quota_exhausted"
  | "capacity_exhausted"
  | "model_unavailable"
  | "provider_unavailable"
  | "provider_auth"
  | "provider_rate_limited"
  | "provider_error"
  | "conflict"
  | "internal";

function statusFor(code: AppErrorCode): number {
  switch (code) {
    case "unauthenticated":
      return 401;
    case "forbidden":
    case "no_subscription":
      return 403;
    case "not_found":
      return 404;
    case "invalid_input":
      return 422;
    case "rate_limited":
    case "provider_rate_limited":
      return 429;
    case "quota_exhausted":
    case "capacity_exhausted":
      return 402;
    case "conflict":
      return 409;
    case "model_unavailable":
    case "provider_unavailable":
    case "provider_auth":
    case "provider_error":
      return 503;
    default:
      return 500;
  }
}
