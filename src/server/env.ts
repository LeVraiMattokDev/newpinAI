import "server-only";
import { z } from "zod";

/**
 * Server environment, validated once at startup.
 * Never import this module from client components.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  /** 32 random bytes, base64. Encrypts provider credentials at rest (AES-256-GCM). */
  APP_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, "base64").length === 32, "APP_ENCRYPTION_KEY must be 32 bytes, base64-encoded"),
  /** Set to "false" only for local http development. Defaults to true in production. */
  SESSION_COOKIE_SECURE: z.enum(["true", "false"]).optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  /** Comma-separated extra origins allowed to POST (e.g. a Tailscale hostname). */
  TRUSTED_ORIGINS: z.string().optional(),
  /** Optional SMTP-less mail transport: in development, emails are written to the dev outbox. */
  MAIL_FROM: z.string().default("PinAI <no-reply@pinai.local>"),
  RESEND_API_KEY: z.string().optional(),
});

function load() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}\nSee .env.example.`);
  }
  return parsed.data;
}

export const env = load();

export const isProduction = env.NODE_ENV === "production";

export const cookieSecure = env.SESSION_COOKIE_SECURE ? env.SESSION_COOKIE_SECURE === "true" : isProduction;

if (isProduction && !cookieSecure) {
  console.warn(
    "[pinai] SESSION_COOKIE_SECURE=false in production: session cookies are sent over plain HTTP and HSTS is off. Only acceptable on a private network (e.g. a Tailscale tailnet).",
  );
}
