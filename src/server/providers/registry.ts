import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { decryptSecret } from "@/server/lib/crypto";
import { AppError } from "@/server/lib/errors";
import { getSetting } from "@/server/lib/settings";
import { DemoProvider } from "./demo";
import { MistralProvider } from "./mistral";
import type { ChatProvider } from "./types";

/**
 * Model routing. Adding a provider = implement `ChatProvider`, add its kind to
 * the `provider_kind` enum, and handle it in `instantiate()`.
 */
export type Route = {
  model: schema.Model;
  provider: ChatProvider;
  account: schema.ProviderAccount | null; // null in demo mode
  isDemo: boolean;
};

export async function listEnabledModels() {
  return db.select().from(schema.models).where(eq(schema.models.enabled, true)).orderBy(asc(schema.models.sortOrder));
}

export function instantiate(account: schema.ProviderAccount): ChatProvider {
  switch (account.kind) {
    case "mistral":
      return new MistralProvider(decryptSecret(account.encryptedSecret), account.baseUrl);
  }
}

export async function getMistralProvider(account: schema.ProviderAccount) {
  return new MistralProvider(decryptSecret(account.encryptedSecret), account.baseUrl);
}

/** Pick the account that should serve this request. Prefers accounts open to subscribers for non-admins. */
async function pickAccount(kind: schema.ProviderAccount["kind"], isAdmin: boolean) {
  const accounts = await db
    .select()
    .from(schema.providerAccounts)
    .where(and(eq(schema.providerAccounts.kind, kind), eq(schema.providerAccounts.enabled, true)))
    .orderBy(desc(schema.providerAccounts.allowSubscribers), asc(schema.providerAccounts.createdAt));
  if (!accounts.length) return null;
  if (isAdmin) return accounts[0]!;
  return accounts.find((a) => a.allowSubscribers) ?? accounts[0]!; // reservation enforces allowSubscribers
}

export async function resolveRoute(modelSlug: string, user: { role: "user" | "admin" }): Promise<Route> {
  const [model] = await db.select().from(schema.models).where(eq(schema.models.slug, modelSlug)).limit(1);
  if (!model || !model.enabled) throw new AppError("model_unavailable", "This model is not available.");

  const mode = await getSetting("provider_mode");
  if (mode === "demo") {
    return { model, provider: new DemoProvider(model.displayName), account: null, isDemo: true };
  }
  const account = await pickAccount(model.providerKind, user.role === "admin");
  if (!account) {
    throw new AppError("provider_unavailable", "Live models are not connected yet. An administrator needs to connect the provider.");
  }
  return { model, provider: instantiate(account), account, isDemo: false };
}
