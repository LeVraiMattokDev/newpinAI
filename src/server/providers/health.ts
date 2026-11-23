import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { log } from "@/server/lib/logger";
import type { ProviderError } from "./types";

/** Record a provider failure for the admin dashboard (no message content is stored). */
export async function recordProviderError(accountId: string | null, modelSlug: string, err: ProviderError) {
  log.warn("provider_error", { code: err.code, httpStatus: err.httpStatus, model: modelSlug, demo: accountId === null });
  try {
    await db.insert(schema.providerEvents).values({
      providerAccountId: accountId,
      level: "error",
      code: err.code,
      message: err.message.slice(0, 500),
      httpStatus: err.httpStatus ?? null,
      modelSlug,
    });
    if (accountId && err.code === "auth") {
      await db
        .update(schema.providerAccounts)
        .set({ status: "error", lastError: err.message.slice(0, 500), lastCheckedAt: new Date() })
        .where(eq(schema.providerAccounts.id, accountId));
    }
  } catch (e) {
    log.error("provider_event_write_failed", { error: e });
  }
}
