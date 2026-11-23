import "server-only";
import { and, count, desc, eq, gte, ilike, or, sql, sum } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { addPeriod, getWallet, lockWallet, subscriptionCapacity } from "@/server/billing/credits";
import { getUsageSummary } from "@/server/billing/usage";
import { audit } from "@/server/lib/audit";
import { encryptSecret, secretHint } from "@/server/lib/crypto";
import { AppError } from "@/server/lib/errors";
import { getSetting, setSetting } from "@/server/lib/settings";
import { getMistralProvider } from "@/server/providers/registry";
import { ProviderError } from "@/server/providers/types";
import { tokenCost } from "@/lib/money";
import type { SessionUser } from "@/server/auth/session";

const DAY = 24 * 60 * 60 * 1000;

// ─── Overview ───────────────────────────────────────────────────────────────

export async function getOverview() {
  const since7 = new Date(Date.now() - 7 * DAY);
  const [[users], [activeUsers], [subs], [usage7], [errors7], accounts, mode, plan, capacity] = await Promise.all([
    db.select({ n: count() }).from(schema.users),
    db
      .select({ n: sql<number>`count(distinct ${schema.usageEvents.userId})`.mapWith(Number) })
      .from(schema.usageEvents)
      .where(gte(schema.usageEvents.createdAt, since7)),
    db.select({ n: count() }).from(schema.subscriptions).where(eq(schema.subscriptions.status, "active")),
    db
      .select({
        cost: sum(schema.usageEvents.cost).mapWith(Number),
        requests: count(),
        demoCost: sql<number>`coalesce(sum(${schema.usageEvents.cost}) filter (where ${schema.usageEvents.costSource} = 'demo'), 0)`.mapWith(Number),
        estimated: sql<number>`count(*) filter (where ${schema.usageEvents.needsReconciliation})`.mapWith(Number),
      })
      .from(schema.usageEvents)
      .where(and(gte(schema.usageEvents.createdAt, since7), eq(schema.usageEvents.status, "settled"))),
    db.select({ n: count() }).from(schema.providerEvents).where(and(gte(schema.providerEvents.createdAt, since7), eq(schema.providerEvents.level, "error"))),
    db.select().from(schema.providerAccounts).orderBy(schema.providerAccounts.createdAt),
    getSetting("provider_mode"),
    getSetting("plan"),
    subscriptionCapacity(),
  ]);
  const primary = accounts.find((a) => a.enabled) ?? null;
  let dbOk = true;
  try {
    await db.execute(sql`select 1`);
  } catch {
    dbOk = false;
  }
  return {
    totals: {
      users: Number(users!.n),
      activeUsers7d: activeUsers!.n ?? 0,
      activeSubscriptions: Number(subs!.n),
      /** Theoretical: Stripe is not integrated; manual plans are not billed. */
      theoreticalMrrCents: Number(subs!.n) * plan.monthlyPriceCents,
      cost7d: usage7!.cost ?? 0,
      demoCost7d: usage7!.demoCost ?? 0,
      requests7d: Number(usage7!.requests ?? 0),
      estimatedEvents7d: usage7!.estimated ?? 0,
      providerErrors7d: Number(errors7!.n),
    },
    capacity,
    plan,
    mode,
    provider: primary
      ? {
          id: primary.id,
          label: primary.label,
          status: primary.status,
          budget: primary.budget,
          reserve: primary.reserve,
          periodUsed: primary.periodUsed,
          periodReserved: primary.periodReserved,
          remaining: Math.max(0, primary.budget - primary.periodUsed - primary.periodReserved),
          periodEnd: primary.periodEnd.toISOString(),
          budgetPeriod: primary.budgetPeriod,
          allowSubscribers: primary.allowSubscribers,
        }
      : null,
    services: {
      database: dbOk ? "ok" : "error",
      provider: mode === "demo" ? "demo" : primary ? primary.status : "not_connected",
    },
  };
}

// ─── Users ──────────────────────────────────────────────────────────────────

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function searchUsers(q: string, limit = 50) {
  const pattern = `%${escapeLike(q.trim())}%`;
  const rows = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      status: schema.users.status,
      createdAt: schema.users.createdAt,
      lastActiveAt: schema.users.lastActiveAt,
      subscriptionStatus: schema.subscriptions.status,
      walletUsed: schema.creditWallets.used,
      walletAllowance: schema.creditWallets.allowance,
      walletPeriodEnd: schema.creditWallets.periodEnd,
    })
    .from(schema.users)
    .leftJoin(schema.subscriptions, and(eq(schema.subscriptions.userId, schema.users.id), eq(schema.subscriptions.status, "active")))
    .leftJoin(schema.creditWallets, eq(schema.creditWallets.userId, schema.users.id))
    .where(q.trim() ? or(ilike(schema.users.email, pattern), ilike(schema.users.name, pattern)) : undefined)
    .orderBy(desc(schema.users.createdAt))
    .limit(limit);
  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    lastActiveAt: r.lastActiveAt?.toISOString() ?? null,
    walletPeriodEnd: r.walletPeriodEnd?.toISOString() ?? null,
    hasActivePlan: r.subscriptionStatus === "active",
  }));
}

/** Profile + usage metadata. Conversation *content* is deliberately not exposed to administrators. */
export async function getUserDetail(userId: string) {
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!user) throw new AppError("not_found", "User not found.");
  const [[convs], usage, subs, auditRows] = await Promise.all([
    db.select({ n: count() }).from(schema.conversations).where(eq(schema.conversations.userId, userId)),
    getUsageSummary(userId),
    db.select().from(schema.subscriptions).where(eq(schema.subscriptions.userId, userId)).orderBy(desc(schema.subscriptions.createdAt)),
    db
      .select()
      .from(schema.auditLogs)
      .where(and(eq(schema.auditLogs.targetType, "user"), eq(schema.auditLogs.targetId, userId)))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(30),
  ]);
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      weeklyAllowanceOverride: user.weeklyAllowanceOverride,
      createdAt: user.createdAt.toISOString(),
      lastActiveAt: user.lastActiveAt?.toISOString() ?? null,
    },
    conversationCount: Number(convs!.n),
    usage: { ...usage, history: usage.history.map(({ conversationId: _c, ...h }) => (void _c, h)) },
    subscriptions: subs.map((s) => ({
      id: s.id,
      status: s.status,
      source: s.source,
      startedAt: s.startedAt.toISOString(),
      canceledAt: s.canceledAt?.toISOString() ?? null,
    })),
    audit: auditRows.map((a) => ({ id: a.id, action: a.action, metadata: a.metadata, createdAt: a.createdAt.toISOString(), actorId: a.actorId })),
  };
}

export async function assignSubscription(actor: SessionUser, userId: string) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(4243)`); // serialize capacity checks
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId));
    if (!user) throw new AppError("not_found", "User not found.");
    const [existing] = await tx
      .select()
      .from(schema.subscriptions)
      .where(and(eq(schema.subscriptions.userId, userId), eq(schema.subscriptions.status, "active")));
    if (existing) throw new AppError("conflict", "This user already has an active plan.");
    const cap = await subscriptionCapacity(tx);
    if (cap.available <= 0) {
      throw new AppError("capacity_exhausted", `All ${cap.limit} plan slots are in use. Raise the provider's subscriber limit first.`, 409);
    }
    await tx.insert(schema.subscriptions).values({ userId, source: "manual", assignedBy: actor.id });
    // Start a fresh weekly window from activation.
    const now = new Date();
    await lockWallet(tx, userId);
    await tx
      .update(schema.creditWallets)
      .set({ periodStart: now, periodEnd: addPeriod(now, "weekly"), used: 0 })
      .where(eq(schema.creditWallets.userId, userId));
    await audit({ actorId: actor.id, action: "subscription.assign", targetType: "user", targetId: userId, metadata: { source: "manual" } }, tx);
  });
}

export async function revokeSubscription(actor: SessionUser, userId: string) {
  const rows = await db
    .update(schema.subscriptions)
    .set({ status: "canceled", canceledAt: new Date() })
    .where(and(eq(schema.subscriptions.userId, userId), eq(schema.subscriptions.status, "active")))
    .returning({ id: schema.subscriptions.id });
  if (!rows.length) throw new AppError("not_found", "This user has no active plan.");
  await audit({ actorId: actor.id, action: "subscription.revoke", targetType: "user", targetId: userId });
}

export async function setUserStatus(actor: SessionUser, userId: string, status: "active" | "suspended") {
  if (actor.id === userId) throw new AppError("invalid_input", "You cannot suspend your own account.");
  const [u] = await db.update(schema.users).set({ status }).where(eq(schema.users.id, userId)).returning({ id: schema.users.id });
  if (!u) throw new AppError("not_found", "User not found.");
  if (status === "suspended") await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  await audit({ actorId: actor.id, action: status === "suspended" ? "user.suspend" : "user.reactivate", targetType: "user", targetId: userId });
}

export async function setUserRole(actor: SessionUser, userId: string, role: "user" | "admin") {
  if (actor.id === userId && role !== "admin") throw new AppError("invalid_input", "You cannot remove your own administrator role.");
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(4244)`); // serialize role changes (never zero admins)
    if (role === "user") {
      const [{ n }] = (await tx.select({ n: count() }).from(schema.users).where(eq(schema.users.role, "admin"))) as [{ n: number }];
      if (Number(n) <= 1) throw new AppError("invalid_input", "PinAI needs at least one administrator.");
    }
    const [u] = await tx.update(schema.users).set({ role }).where(eq(schema.users.id, userId)).returning({ id: schema.users.id });
    if (!u) throw new AppError("not_found", "User not found.");
    await audit({ actorId: actor.id, action: "user.role_change", targetType: "user", targetId: userId, metadata: { role } }, tx);
  });
}

export async function setAllowanceOverride(actor: SessionUser, userId: string, allowance: number | null) {
  if (allowance !== null && (allowance < 0 || allowance > 1_000_000_000)) throw new AppError("invalid_input", "Allowance out of range.");
  const [u] = await db.update(schema.users).set({ weeklyAllowanceOverride: allowance }).where(eq(schema.users.id, userId)).returning({ id: schema.users.id });
  if (!u) throw new AppError("not_found", "User not found.");
  await getWallet(userId); // apply immediately
  await audit({ actorId: actor.id, action: "user.allowance_override", targetType: "user", targetId: userId, metadata: { allowance } });
}

/** Start a new weekly window now (e.g. after a support incident). */
export async function resetUserWeek(actor: SessionUser, userId: string) {
  await db.transaction(async (tx) => {
    await lockWallet(tx, userId);
    const now = new Date();
    await tx
      .update(schema.creditWallets)
      .set({ periodStart: now, periodEnd: addPeriod(now, "weekly"), used: 0 })
      .where(eq(schema.creditWallets.userId, userId));
    await audit({ actorId: actor.id, action: "user.week_reset", targetType: "user", targetId: userId }, tx);
  });
}

// ─── Providers ──────────────────────────────────────────────────────────────

export type ProviderAccountDTO = Omit<schema.ProviderAccount, "encryptedSecret" | "periodStart" | "periodEnd" | "lastCheckedAt" | "createdAt" | "updatedAt"> & {
  periodStart: string;
  periodEnd: string;
  lastCheckedAt: string | null;
  createdAt: string;
};

function toDTO(a: schema.ProviderAccount): ProviderAccountDTO {
  const { encryptedSecret: _secret, ...rest } = a;
  void _secret;
  return {
    ...rest,
    periodStart: a.periodStart.toISOString(),
    periodEnd: a.periodEnd.toISOString(),
    lastCheckedAt: a.lastCheckedAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
  };
}

export async function listProviderAccounts() {
  const rows = await db.select().from(schema.providerAccounts).orderBy(schema.providerAccounts.createdAt);
  return rows.map(toDTO);
}

export async function listProviderEvents(limit = 50) {
  const rows = await db.select().from(schema.providerEvents).orderBy(desc(schema.providerEvents.createdAt)).limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/** Weekly-equivalent amount available to subscribers. */
function subscriberWeeklyBudget(a: { budget: number; reserve: number; budgetPeriod: "weekly" | "monthly" }) {
  const usable = Math.max(0, a.budget - a.reserve);
  return a.budgetPeriod === "weekly" ? usable : Math.floor((usable * 7) / 30.44);
}

async function assertCoverage(a: { budget: number; reserve: number; budgetPeriod: "weekly" | "monthly"; maxActiveSubscriptions: number }) {
  if (await getSetting("allow_overcommit")) return;
  const plan = await getSetting("plan");
  const needed = a.maxActiveSubscriptions * plan.weeklyAllowance;
  const available = subscriberWeeklyBudget(a);
  if (needed > available) {
    const max = Math.floor(available / Math.max(1, plan.weeklyAllowance));
    throw new AppError(
      "invalid_input",
      `The subscriber limit would over-allocate the provider budget: ${a.maxActiveSubscriptions} plans need $${needed / 1e6}/week but only $${(available / 1e6).toFixed(2)}/week is available after the reserve. Maximum: ${max}. Enable over-allocation explicitly in Settings to bypass.`,
    );
  }
}

export async function connectMistral(
  actor: SessionUser,
  input: { label: string; apiKey: string; credentialType: "plan_key" | "api_key"; baseUrl?: string; budget: number; reserve: number; budgetPeriod: "weekly" | "monthly"; maxActiveSubscriptions: number },
) {
  await assertCoverage(input);
  const baseUrl = input.baseUrl?.replace(/\/+$/, "") || "https://api.mistral.ai";
  if (!/^https:\/\//.test(baseUrl)) throw new AppError("invalid_input", "The API base URL must use https.");
  const now = new Date();
  const [row] = await db
    .insert(schema.providerAccounts)
    .values({
      kind: "mistral",
      label: input.label,
      credentialType: input.credentialType,
      encryptedSecret: encryptSecret(input.apiKey.trim()),
      secretHint: secretHint(input.apiKey.trim()),
      baseUrl,
      allowSubscribers: false, // always starts closed; opening is a separate, audited decision
      budget: input.budget,
      reserve: input.reserve,
      budgetPeriod: input.budgetPeriod,
      maxActiveSubscriptions: input.maxActiveSubscriptions,
      periodStart: now,
      periodEnd: addPeriod(now, input.budgetPeriod),
    })
    .returning();
  await audit({ actorId: actor.id, action: "provider.connect", targetType: "provider_account", targetId: row!.id, metadata: { kind: "mistral", credentialType: input.credentialType, hint: row!.secretHint } });
  const test = await testProviderAccount(actor, row!.id);
  return { account: toDTO(row!), test };
}

export async function replaceProviderKey(actor: SessionUser, accountId: string, apiKey: string, credentialType: "plan_key" | "api_key") {
  const [row] = await db
    .update(schema.providerAccounts)
    .set({
      encryptedSecret: encryptSecret(apiKey.trim()),
      secretHint: secretHint(apiKey.trim()),
      credentialType,
      status: "unknown",
      lastError: null,
      // A personal plan key can never serve subscribers.
      ...(credentialType === "plan_key" ? { allowSubscribers: false } : {}),
    })
    .where(eq(schema.providerAccounts.id, accountId))
    .returning();
  if (!row) throw new AppError("not_found", "Provider account not found.");
  await audit({ actorId: actor.id, action: "provider.replace_key", targetType: "provider_account", targetId: accountId, metadata: { credentialType, hint: row.secretHint } });
  return testProviderAccount(actor, accountId);
}

/** Free check: GET /v1/models. Updates status and the list of accessible models. */
export async function testProviderAccount(actor: SessionUser, accountId: string) {
  const [acct] = await db.select().from(schema.providerAccounts).where(eq(schema.providerAccounts.id, accountId));
  if (!acct) throw new AppError("not_found", "Provider account not found.");
  const provider = await getMistralProvider(acct);
  const catalog = await db.select({ slug: schema.models.slug, providerModelId: schema.models.providerModelId }).from(schema.models);
  try {
    const models = await provider.listModels();
    const ids = new Set(models.flatMap((m) => [m.id, ...(m.aliases ?? [])]));
    await db
      .update(schema.providerAccounts)
      .set({ status: "ok", lastError: null, lastCheckedAt: new Date(), availableModels: models.map((m) => m.id).sort() })
      .where(eq(schema.providerAccounts.id, accountId));
    await db.insert(schema.providerEvents).values({ providerAccountId: accountId, level: "info", code: "connection_ok", message: `Listed ${models.length} models.` });
    await audit({ actorId: actor.id, action: "provider.test", targetType: "provider_account", targetId: accountId, metadata: { ok: true } });
    return {
      ok: true as const,
      modelCount: models.length,
      catalog: catalog.map((c) => ({ ...c, available: ids.has(c.providerModelId) })),
    };
  } catch (err) {
    const message = err instanceof ProviderError ? err.message : "Connection test failed.";
    await db
      .update(schema.providerAccounts)
      .set({ status: "error", lastError: message, lastCheckedAt: new Date() })
      .where(eq(schema.providerAccounts.id, accountId));
    await db.insert(schema.providerEvents).values({
      providerAccountId: accountId,
      level: "error",
      code: err instanceof ProviderError ? err.code : "unknown",
      message,
      httpStatus: err instanceof ProviderError ? (err.httpStatus ?? null) : null,
    });
    await audit({ actorId: actor.id, action: "provider.test", targetType: "provider_account", targetId: accountId, metadata: { ok: false } });
    return { ok: false as const, error: message };
  }
}

export async function updateProviderAccount(
  actor: SessionUser,
  accountId: string,
  patch: {
    label?: string;
    enabled?: boolean;
    budget?: number;
    reserve?: number;
    budgetPeriod?: "weekly" | "monthly";
    maxActiveSubscriptions?: number;
    allowSubscribers?: boolean;
    /** Required when opening an account to subscribers. */
    confirmCommercialUse?: boolean;
  },
) {
  const [acct] = await db.select().from(schema.providerAccounts).where(eq(schema.providerAccounts.id, accountId));
  if (!acct) throw new AppError("not_found", "Provider account not found.");
  const next = { ...acct, ...patch };
  if (next.reserve > next.budget) throw new AppError("invalid_input", "The reserve cannot exceed the budget.");
  if (patch.maxActiveSubscriptions !== undefined || patch.budget !== undefined || patch.reserve !== undefined || patch.budgetPeriod !== undefined) {
    await assertCoverage(next);
  }
  if (patch.allowSubscribers === true && !acct.allowSubscribers) {
    if (acct.credentialType !== "api_key") {
      throw new AppError(
        "invalid_input",
        "A personal plan key cannot serve other users: Mistral's consumer terms prohibit sharing or reselling subscription access. Connect a commercial API key (La Plateforme) to open live models to subscribers.",
      );
    }
    if (!patch.confirmCommercialUse) {
      throw new AppError("invalid_input", "Confirm that this key is covered by Mistral's commercial terms for serving your users.");
    }
  }
  const { confirmCommercialUse: _c, ...dbPatch } = patch;
  void _c;
  const periodChanged = patch.budgetPeriod && patch.budgetPeriod !== acct.budgetPeriod;
  await db
    .update(schema.providerAccounts)
    .set({
      ...dbPatch,
      ...(periodChanged ? { periodEnd: addPeriod(acct.periodStart, patch.budgetPeriod!) } : {}),
    })
    .where(eq(schema.providerAccounts.id, accountId));
  await audit({ actorId: actor.id, action: "provider.update", targetType: "provider_account", targetId: accountId, metadata: dbPatch });
}

/** Align the provider window with the real plan renewal date (e.g. after checking Mistral's console). */
export async function setProviderPeriod(actor: SessionUser, accountId: string, periodStart: Date, usedSoFar?: number) {
  const [acct] = await db.select().from(schema.providerAccounts).where(eq(schema.providerAccounts.id, accountId));
  if (!acct) throw new AppError("not_found", "Provider account not found.");
  await db
    .update(schema.providerAccounts)
    .set({ periodStart, periodEnd: addPeriod(periodStart, acct.budgetPeriod), ...(usedSoFar !== undefined ? { periodUsed: usedSoFar } : {}) })
    .where(eq(schema.providerAccounts.id, accountId));
  await audit({ actorId: actor.id, action: "provider.set_period", targetType: "provider_account", targetId: accountId, metadata: { periodStart: periodStart.toISOString(), usedSoFar } });
}

export async function disconnectProvider(actor: SessionUser, accountId: string) {
  const [row] = await db.delete(schema.providerAccounts).where(eq(schema.providerAccounts.id, accountId)).returning({ id: schema.providerAccounts.id });
  if (!row) throw new AppError("not_found", "Provider account not found.");
  await audit({ actorId: actor.id, action: "provider.disconnect", targetType: "provider_account", targetId: accountId });
}

// ─── Models ─────────────────────────────────────────────────────────────────

export async function listModelsWithStats() {
  const since7 = new Date(Date.now() - 7 * DAY);
  const [models, stats, errs] = await Promise.all([
    db.select().from(schema.models).orderBy(schema.models.sortOrder),
    db
      .select({
        modelSlug: schema.usageEvents.modelSlug,
        requests: count(),
        cost: sum(schema.usageEvents.cost).mapWith(Number),
        outputTokens: sum(schema.usageEvents.outputTokens).mapWith(Number),
        failures: sql<number>`count(*) filter (where ${schema.usageEvents.outcome} = 'failed')`.mapWith(Number),
      })
      .from(schema.usageEvents)
      .where(gte(schema.usageEvents.createdAt, since7))
      .groupBy(schema.usageEvents.modelSlug),
    db
      .select({ modelSlug: schema.providerEvents.modelSlug, n: count() })
      .from(schema.providerEvents)
      .where(and(gte(schema.providerEvents.createdAt, since7), eq(schema.providerEvents.level, "error")))
      .groupBy(schema.providerEvents.modelSlug),
  ]);
  const accounts = await db.select({ models: schema.providerAccounts.availableModels, enabled: schema.providerAccounts.enabled }).from(schema.providerAccounts);
  const live = new Set(accounts.filter((a) => a.enabled).flatMap((a) => a.models ?? []));
  return models.map((m) => {
    const s = stats.find((x) => x.modelSlug === m.slug);
    return {
      ...m,
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
      stats7d: { requests: Number(s?.requests ?? 0), cost: s?.cost ?? 0, outputTokens: s?.outputTokens ?? 0, failures: s?.failures ?? 0, providerErrors: Number(errs.find((e) => e.modelSlug === m.slug)?.n ?? 0) },
      /** null = unknown (no provider connected or not yet tested) */
      availableAtProvider: accounts.length && live.size ? live.has(m.providerModelId) : null,
    };
  });
}

export async function updateModel(
  actor: SessionUser,
  modelId: string,
  patch: Partial<Pick<schema.Model, "enabled" | "displayName" | "description" | "providerModelId" | "inputPrice" | "cachedInputPrice" | "outputPrice" | "maxOutputTokens" | "reasoning" | "sortOrder">>,
) {
  const [row] = await db.update(schema.models).set(patch).where(eq(schema.models.id, modelId)).returning({ id: schema.models.id, slug: schema.models.slug });
  if (!row) throw new AppError("not_found", "Model not found.");
  await audit({ actorId: actor.id, action: "model.update", targetType: "model", targetId: row.slug, metadata: patch as Record<string, unknown> });
}

// ─── Settings & audit ───────────────────────────────────────────────────────

export async function setProviderMode(actor: SessionUser, mode: "demo" | "live") {
  await setSetting("provider_mode", mode);
  await audit({ actorId: actor.id, action: "settings.provider_mode", metadata: { mode } });
}

export async function updatePlanSettings(actor: SessionUser, patch: { weeklyAllowance?: number; signupsEnabled?: boolean; allowOvercommit?: boolean }) {
  if (patch.weeklyAllowance !== undefined) {
    const plan = await getSetting("plan");
    await setSetting("plan", { ...plan, weeklyAllowance: patch.weeklyAllowance });
  }
  if (patch.signupsEnabled !== undefined) await setSetting("signups_enabled", patch.signupsEnabled);
  if (patch.allowOvercommit !== undefined) await setSetting("allow_overcommit", patch.allowOvercommit);
  await audit({ actorId: actor.id, action: "settings.plan", metadata: patch });
}

export async function getSettingsSnapshot() {
  const [mode, plan, signups, overcommit] = await Promise.all([
    getSetting("provider_mode"),
    getSetting("plan"),
    getSetting("signups_enabled"),
    getSetting("allow_overcommit"),
  ]);
  return { mode, plan, signupsEnabled: signups, allowOvercommit: overcommit };
}

export async function listAudit(limit = 100) {
  const rows = await db
    .select({
      id: schema.auditLogs.id,
      action: schema.auditLogs.action,
      targetType: schema.auditLogs.targetType,
      targetId: schema.auditLogs.targetId,
      metadata: schema.auditLogs.metadata,
      createdAt: schema.auditLogs.createdAt,
      actorEmail: schema.users.email,
    })
    .from(schema.auditLogs)
    .leftJoin(schema.users, eq(schema.users.id, schema.auditLogs.actorId))
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/** Estimated cost of an admin model test, shown before running it. */
export function estimateTestCost(model: schema.Model) {
  return tokenCost(60, model.inputPrice) + tokenCost(64, model.outputPrice);
}

/**
 * Send a tiny real request through the normal routing + credit path (charged to the
 * administrator's own wallet and recorded as kind "admin_test").
 */
export async function testModel(actor: SessionUser, modelId: string) {
  const { resolveRoute } = await import("@/server/providers/registry");
  const { reserveCredits, settleCredits, estimateInputTokens } = await import("@/server/billing/credits");
  const [model] = await db.select().from(schema.models).where(eq(schema.models.id, modelId));
  if (!model) throw new AppError("not_found", "Model not found.");
  const route = await resolveRoute(model.slug, actor);
  const messages = [{ role: "user" as const, content: "Reply with exactly one word: ready" }];
  const reservation = await reserveCredits({
    userId: actor.id,
    isAdmin: true,
    model: route.model,
    inputTokens: estimateInputTokens(messages.map((m) => m.content)),
    requestedMaxTokens: 64,
    providerAccountId: route.account?.id ?? null,
    kind: "admin_test",
  });
  const started = Date.now();
  let text = "";
  let usage: { inputTokens: number; outputTokens: number } | null = null;
  let error: string | null = null;
  try {
    for await (const ev of route.provider.stream({
      providerModelId: route.model.providerModelId,
      messages,
      maxTokens: reservation.maxOutputTokens,
      reasoningEffort: route.model.reasoning.off,
      signal: AbortSignal.timeout(45_000),
    })) {
      if (ev.type === "text") text += ev.text;
      if (ev.type === "usage") usage = ev;
    }
  } catch (err) {
    error = err instanceof ProviderError ? `${err.code}: ${err.message}` : "Request failed.";
    if (err instanceof ProviderError) {
      const { recordProviderError } = await import("@/server/providers/health");
      await recordProviderError(route.account?.id ?? null, model.slug, err);
    }
  }
  const inT = usage?.inputTokens ?? (text ? 20 : 0);
  const outT = usage?.outputTokens ?? Math.ceil(text.length / 4);
  const cost = tokenCost(inT, route.model.inputPrice) + tokenCost(outT, route.model.outputPrice);
  await settleCredits(reservation.eventId, {
    cost,
    costSource: route.isDemo ? "demo" : usage ? "provider_usage" : "estimated",
    inputTokens: inT,
    outputTokens: outT,
    outcome: error ? "failed" : "completed",
    errorCode: error ? "test_failed" : null,
  });
  await audit({ actorId: actor.id, action: "model.test", targetType: "model", targetId: model.slug, metadata: { ok: !error, demo: route.isDemo } });
  return {
    ok: !error,
    demo: route.isDemo,
    latencyMs: Date.now() - started,
    reply: text.slice(0, 400),
    usageReported: Boolean(usage),
    inputTokens: inT,
    outputTokens: outT,
    cost,
    error,
  };
}
