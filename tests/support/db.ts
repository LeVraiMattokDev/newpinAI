import { sql } from "drizzle-orm";
import { db, schema } from "@/server/db";

export async function resetDb() {
  await db.execute(
    sql`truncate table usage_events, messages, conversations, credit_wallets, subscriptions, sessions, password_reset_tokens, provider_events, provider_accounts, audit_logs, app_settings, models, users restart identity cascade`,
  );
}

let n = 0;
export async function makeUser(opts: { role?: "user" | "admin"; plan?: boolean; allowance?: number } = {}) {
  n++;
  const [u] = await db
    .insert(schema.users)
    .values({
      email: `user${n}-${Date.now()}@test.local`,
      name: `User ${n}`,
      passwordHash: "x",
      role: opts.role ?? "user",
      weeklyAllowanceOverride: opts.allowance ?? null,
    })
    .returning();
  if (opts.plan) await db.insert(schema.subscriptions).values({ userId: u!.id });
  return u!;
}

export async function makeModel(overrides: Partial<typeof schema.models.$inferInsert> = {}) {
  const [m] = await db
    .insert(schema.models)
    .values({
      slug: `m-${Math.random().toString(36).slice(2, 8)}`,
      displayName: "Test Model",
      vendor: "Test",
      providerKind: "mistral",
      providerModelId: "test-model",
      contextWindow: 100_000,
      maxOutputTokens: 1000,
      inputPrice: 1_000_000, // $1 / 1M
      cachedInputPrice: 100_000,
      outputPrice: 2_000_000, // $2 / 1M
      reasoning: { off: "none", on: "high" },
      ...overrides,
    })
    .returning();
  return m!;
}

export async function makeProviderAccount(overrides: Partial<typeof schema.providerAccounts.$inferInsert> = {}) {
  const now = new Date();
  const { encryptSecret } = await import("@/server/lib/crypto");
  const [a] = await db
    .insert(schema.providerAccounts)
    .values({
      kind: "mistral",
      label: "Test",
      credentialType: "api_key",
      encryptedSecret: encryptSecret("test-secret-key"),
      secretHint: "••••-key",
      baseUrl: "https://api.mistral.test",
      allowSubscribers: true,
      budget: 300_000_000,
      reserve: 100_000_000,
      periodStart: now,
      periodEnd: new Date(now.getTime() + 7 * 864e5),
      ...overrides,
    })
    .returning();
  return a!;
}
