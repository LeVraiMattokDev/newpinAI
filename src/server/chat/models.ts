import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { hasActiveSubscription } from "@/server/billing/credits";
import { getSetting } from "@/server/lib/settings";
import { listEnabledModels } from "@/server/providers/registry";
import type { SessionUser } from "@/server/auth/session";

export type Access = "ok" | "no_subscription" | "not_open" | "not_connected";

export type PublicModel = {
  slug: string;
  displayName: string;
  vendor: string;
  description: string;
  contextWindow: number;
  supportsReasoning: boolean;
  inputPrice: number;
  outputPrice: number;
};

/** Models the caller can pick, plus whether they can actually send right now and why not. */
export async function getModelCatalog(user: SessionUser) {
  const mode = await getSetting("provider_mode");
  const models = await listEnabledModels();
  let access: Access = "ok";
  if (user.role !== "admin" && !(await hasActiveSubscription(user.id))) access = "no_subscription";
  else if (mode === "live") {
    const accounts = await db
      .select({ allow: schema.providerAccounts.allowSubscribers })
      .from(schema.providerAccounts)
      .where(and(eq(schema.providerAccounts.enabled, true), eq(schema.providerAccounts.kind, "mistral")));
    if (!accounts.length) access = "not_connected";
    else if (user.role !== "admin" && !accounts.some((a) => a.allow)) access = "not_open";
  }
  const publicModels: PublicModel[] = models.map((m) => ({
    slug: m.slug,
    displayName: m.displayName,
    vendor: m.vendor,
    description: m.description,
    contextWindow: m.contextWindow,
    supportsReasoning: m.reasoning.on !== null,
    inputPrice: m.inputPrice,
    outputPrice: m.outputPrice,
  }));
  return { mode, access, models: publicModels };
}
