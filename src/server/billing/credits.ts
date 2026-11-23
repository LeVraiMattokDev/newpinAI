import "server-only";
import { and, count, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import type { Tx } from "@/server/db";
import { AppError } from "@/server/lib/errors";
import { getSetting } from "@/server/lib/settings";
import { tokenCost } from "@/lib/money";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** Reservations older than this are considered orphaned (crashed process) and released. */
const STALE_RESERVATION_MS = 15 * 60 * 1000;
/** Below this many affordable output tokens a request is refused rather than truncated. */
const MIN_OUTPUT_TOKENS = 256;

// ─── Period arithmetic ──────────────────────────────────────────────────────

export function addPeriod(start: Date, period: "weekly" | "monthly", n = 1): Date {
  if (period === "weekly") return new Date(start.getTime() + n * WEEK_MS);
  const d = new Date(start);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d;
}

/** Advance a window so that it contains `now`. Returns null when it already does. */
export function rollWindow(periodStart: Date, periodEnd: Date, period: "weekly" | "monthly", now = new Date()) {
  if (now < periodEnd) return null;
  let start = periodStart;
  let end = periodEnd;
  // Bounded loop (at most a few hundred iterations even after years of inactivity).
  for (let i = 0; i < 1000 && now >= end; i++) {
    start = end;
    end = addPeriod(start, period);
  }
  return { periodStart: start, periodEnd: end };
}

// ─── Wallets ────────────────────────────────────────────────────────────────

async function allowanceFor(tx: Tx, userId: string): Promise<number> {
  const [u] = await tx
    .select({ override: schema.users.weeklyAllowanceOverride })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  if (u?.override != null) return u.override;
  return (await getSetting("plan", tx)).weeklyAllowance;
}

/** Lock (FOR UPDATE) and return the user's wallet, creating it or rolling its window as needed. */
export async function lockWallet(tx: Tx, userId: string) {
  const allowance = await allowanceFor(tx, userId);
  let [wallet] = await tx.select().from(schema.creditWallets).where(eq(schema.creditWallets.userId, userId)).for("update");
  if (!wallet) {
    const now = new Date();
    await tx
      .insert(schema.creditWallets)
      .values({ userId, periodStart: now, periodEnd: addPeriod(now, "weekly"), allowance })
      .onConflictDoNothing();
    [wallet] = await tx.select().from(schema.creditWallets).where(eq(schema.creditWallets.userId, userId)).for("update");
  }
  if (!wallet) throw new AppError("internal", "Wallet could not be created.");
  const rolled = rollWindow(wallet.periodStart, wallet.periodEnd, "weekly");
  // Weekly credits do not carry over: a new window starts from zero usage.
  if (rolled || wallet.allowance !== allowance) {
    const patch = rolled ? { ...rolled, used: 0, allowance } : { allowance };
    [wallet] = await tx.update(schema.creditWallets).set(patch).where(eq(schema.creditWallets.userId, userId)).returning();
  }
  return wallet!;
}

export type WalletSnapshot = {
  allowance: number;
  used: number;
  reserved: number;
  remaining: number;
  periodStart: Date;
  periodEnd: Date;
};

export async function getWallet(userId: string): Promise<WalletSnapshot> {
  return db.transaction(async (tx) => {
    const w = await lockWallet(tx, userId);
    return {
      allowance: w.allowance,
      used: w.used,
      reserved: w.reserved,
      remaining: Math.max(0, w.allowance - w.used - w.reserved),
      periodStart: w.periodStart,
      periodEnd: w.periodEnd,
    };
  });
}

// ─── Provider budget ────────────────────────────────────────────────────────

export async function lockProviderAccount(tx: Tx, accountId: string) {
  let [acct] = await tx.select().from(schema.providerAccounts).where(eq(schema.providerAccounts.id, accountId)).for("update");
  if (!acct) throw new AppError("provider_unavailable", "Provider account not found.");
  const rolled = rollWindow(acct.periodStart, acct.periodEnd, acct.budgetPeriod);
  if (rolled) {
    [acct] = await tx
      .update(schema.providerAccounts)
      .set({ ...rolled, periodUsed: 0 })
      .where(eq(schema.providerAccounts.id, accountId))
      .returning();
  }
  return acct!;
}

// ─── Subscriptions ──────────────────────────────────────────────────────────

export async function hasActiveSubscription(userId: string, tx?: Tx) {
  const [row] = await (tx ?? db)
    .select({ id: schema.subscriptions.id })
    .from(schema.subscriptions)
    .where(
      and(
        eq(schema.subscriptions.userId, userId),
        eq(schema.subscriptions.status, "active"),
        or(isNull(schema.subscriptions.currentPeriodEnd), gt(schema.subscriptions.currentPeriodEnd, new Date())),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function subscriptionCapacity(tx?: Tx) {
  const q = tx ?? db;
  const [{ active }] = (await q
    .select({ active: count() })
    .from(schema.subscriptions)
    .where(eq(schema.subscriptions.status, "active"))) as [{ active: number }];
  const accounts = await q
    .select({ max: schema.providerAccounts.maxActiveSubscriptions })
    .from(schema.providerAccounts)
    .where(eq(schema.providerAccounts.enabled, true));
  // Until a provider account exists, the initial policy (10) applies.
  const limit = accounts.length ? accounts.reduce((s, a) => s + a.max, 0) : 10;
  return { active: Number(active), limit, available: Math.max(0, limit - Number(active)) };
}

// ─── Reservation lifecycle ──────────────────────────────────────────────────

export type PricedModel = Pick<schema.Model, "slug" | "inputPrice" | "outputPrice" | "maxOutputTokens">;

/**
 * Conservative token estimate: ~3 ASCII characters per token, and one token per
 * non-ASCII character (CJK and other scripts tokenize far denser than English).
 */
export function estimateTokens(text: string): number {
  let ascii = 0;
  let other = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) < 128) ascii++;
    else other++;
  }
  return Math.ceil(ascii / 3) + other;
}

export function estimateInputTokens(texts: string[]): number {
  return texts.reduce((n, t) => n + estimateTokens(t) + 8, 16);
}

export type Reservation = {
  eventId: string;
  amount: number;
  maxOutputTokens: number;
  providerAccountId: string | null;
};

/**
 * Atomically reserve credits for one generation, on both the user's wallet and
 * (in live mode) the provider account budget. Concurrent requests serialize on
 * the row locks, so the sum of reservations can never exceed what is available.
 */
export async function reserveCredits(input: {
  userId: string;
  isAdmin: boolean;
  model: PricedModel;
  inputTokens: number;
  requestedMaxTokens?: number;
  providerAccountId: string | null; // null = demo provider
  conversationId?: string;
  kind?: "chat" | "title" | "admin_test";
}): Promise<Reservation> {
  await releaseStaleReservations();
  return db.transaction(async (tx) => {
    if (!input.isAdmin && !(await hasActiveSubscription(input.userId, tx))) {
      throw new AppError("no_subscription", "An active PinAI plan is required to send messages.");
    }
    const cap = await getSetting("max_request_reservation", tx);
    const inputCost = tokenCost(input.inputTokens, input.model.inputPrice);
    let maxTokens = Math.min(input.requestedMaxTokens ?? input.model.maxOutputTokens, input.model.maxOutputTokens);
    const fullEstimate = inputCost + tokenCost(maxTokens, input.model.outputPrice);

    const wallet = await lockWallet(tx, input.userId);
    const walletRemaining = wallet.allowance - wallet.used - wallet.reserved;

    let providerRemaining = Number.POSITIVE_INFINITY;
    let acct: schema.ProviderAccount | null = null;
    if (input.providerAccountId) {
      acct = await lockProviderAccount(tx, input.providerAccountId);
      if (!acct.enabled) throw new AppError("provider_unavailable", "The model provider is currently disabled.");
      if (!acct.allowSubscribers && !input.isAdmin) {
        throw new AppError("model_unavailable", "Live models are not open to subscribers yet. Please try again later.");
      }
      // Subscriber traffic may not dip into the reserve; administrators' tests may.
      const ceiling = input.isAdmin ? acct.budget : acct.budget - acct.reserve;
      providerRemaining = ceiling - acct.periodUsed - acct.periodReserved;
    }

    const available = Math.min(walletRemaining, providerRemaining, cap);
    let amount = fullEstimate;
    if (available < fullEstimate) {
      // Shrink the output budget to what can be paid for, instead of overspending.
      const affordable = Math.floor(((available - inputCost) * 1_000_000) / Math.max(1, input.model.outputPrice));
      if (affordable < MIN_OUTPUT_TOKENS) {
        if (walletRemaining <= providerRemaining && walletRemaining <= cap) {
          throw new AppError("quota_exhausted", "You have used this week's credits. They renew at the start of your next week.", 402, {
            renewsAt: wallet.periodEnd.toISOString(),
          });
        }
        if (providerRemaining <= cap) {
          throw new AppError("capacity_exhausted", "PinAI has reached its shared capacity for this period. Please try again later.");
        }
        throw new AppError("invalid_input", "This conversation is too long to send in one request.");
      }
      maxTokens = Math.min(maxTokens, affordable);
      amount = inputCost + tokenCost(maxTokens, input.model.outputPrice);
    }

    await tx
      .update(schema.creditWallets)
      .set({ reserved: sql`${schema.creditWallets.reserved} + ${amount}` })
      .where(eq(schema.creditWallets.userId, input.userId));
    if (acct) {
      await tx
        .update(schema.providerAccounts)
        .set({ periodReserved: sql`${schema.providerAccounts.periodReserved} + ${amount}` })
        .where(eq(schema.providerAccounts.id, acct.id));
    }
    const [event] = await tx
      .insert(schema.usageEvents)
      .values({
        userId: input.userId,
        conversationId: input.conversationId ?? null,
        providerAccountId: acct?.id ?? null,
        modelSlug: input.model.slug,
        kind: input.kind ?? "chat",
        reservedAmount: amount,
        walletPeriodStart: wallet.periodStart,
        providerPeriodStart: acct?.periodStart ?? null,
      })
      .returning({ id: schema.usageEvents.id });
    return { eventId: event!.id, amount, maxOutputTokens: maxTokens, providerAccountId: acct?.id ?? null };
  });
}

export type Settlement = {
  cost: number;
  costSource: "provider_usage" | "estimated" | "demo";
  inputTokens: number;
  outputTokens: number;
  outcome: "completed" | "stopped" | "failed";
  errorCode?: string | null;
  messageId?: string | null;
  needsReconciliation?: boolean;
  /**
   * Amount added to the provider ledger. Defaults to `cost` (0 for demo traffic).
   * Orphaned reservations charge the provider conservatively while charging the user nothing.
   */
  providerCharge?: number;
  /** "released": the request never reached the provider (nothing billed anywhere). */
  status?: "settled" | "released";
};

/** Replace a reservation with the real (or clearly-flagged estimated) cost. Idempotent. */
export async function settleCredits(eventId: string, s: Settlement): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [event] = await tx.select().from(schema.usageEvents).where(eq(schema.usageEvents.id, eventId)).for("update");
    if (!event || event.status !== "reserved") return false;
    const wallet = await lockWallet(tx, event.userId);
    const sameWalletWindow = event.walletPeriodStart?.getTime() === wallet.periodStart.getTime();
    await tx
      .update(schema.creditWallets)
      .set({
        // Reservations are always released, whatever window they were taken in.
        reserved: sql`greatest(0, ${schema.creditWallets.reserved} - ${event.reservedAmount})`,
        // Usage from a window that already rolled over is recorded but not charged to the new week.
        used: sameWalletWindow ? sql`${schema.creditWallets.used} + ${s.cost}` : schema.creditWallets.used,
      })
      .where(eq(schema.creditWallets.userId, event.userId));

    if (event.providerAccountId) {
      const [exists] = await tx
        .select({ id: schema.providerAccounts.id })
        .from(schema.providerAccounts)
        .where(eq(schema.providerAccounts.id, event.providerAccountId));
      if (exists) {
        const acct = await lockProviderAccount(tx, event.providerAccountId);
        const sameProviderWindow = event.providerPeriodStart?.getTime() === acct.periodStart.getTime();
        const charge = s.status === "released" ? 0 : (s.providerCharge ?? (s.costSource === "demo" ? 0 : s.cost));
        await tx
          .update(schema.providerAccounts)
          .set({
            periodReserved: sql`greatest(0, ${schema.providerAccounts.periodReserved} - ${event.reservedAmount})`,
            periodUsed: sameProviderWindow ? sql`${schema.providerAccounts.periodUsed} + ${charge}` : schema.providerAccounts.periodUsed,
          })
          .where(eq(schema.providerAccounts.id, acct.id));
      }
    }

    let messageId: string | null = s.messageId ?? event.messageId;
    if (messageId) {
      const [m] = await tx.select({ id: schema.messages.id }).from(schema.messages).where(eq(schema.messages.id, messageId));
      if (!m) messageId = null; // the message was deleted meanwhile
    }
    await tx
      .update(schema.usageEvents)
      .set({
        status: s.status ?? "settled",
        cost: s.cost,
        costSource: s.costSource,
        inputTokens: s.inputTokens,
        outputTokens: s.outputTokens,
        outcome: s.outcome,
        errorCode: s.errorCode ?? null,
        messageId,
        needsReconciliation: s.needsReconciliation ?? s.costSource === "estimated",
        settledAt: new Date(),
      })
      .where(eq(schema.usageEvents.id, eventId));
    return true;
  });
}

/** Release a reservation whose request never reached the provider. */
export function releaseReservation(eventId: string, errorCode: string) {
  return settleCredits(eventId, {
    cost: 0,
    costSource: "estimated",
    inputTokens: 0,
    outputTokens: 0,
    outcome: "failed",
    errorCode,
    needsReconciliation: false,
    status: "released",
  });
}

/** Keep a long-running generation from being treated as orphaned. */
export async function heartbeat(eventId: string) {
  await db.update(schema.usageEvents).set({ heartbeatAt: new Date() }).where(eq(schema.usageEvents.id, eventId));
}

/**
 * Release reservations orphaned by a crashed or killed process (no heartbeat for
 * 15 minutes). The user is not charged; the provider ledger conservatively keeps
 * the reserved amount (the provider may have billed it) and the event is flagged.
 * Safe under concurrency: settleCredits only transitions a still-reserved event once.
 */
export async function releaseStaleReservations() {
  const cutoff = new Date(Date.now() - STALE_RESERVATION_MS);
  const stale = await db
    .select({ id: schema.usageEvents.id, amount: schema.usageEvents.reservedAmount })
    .from(schema.usageEvents)
    .where(and(eq(schema.usageEvents.status, "reserved"), sql`coalesce(${schema.usageEvents.heartbeatAt}, ${schema.usageEvents.createdAt}) < ${cutoff.toISOString()}::timestamptz`))
    .limit(50);
  for (const e of stale) {
    await settleCredits(e.id, {
      cost: 0,
      costSource: "estimated",
      inputTokens: 0,
      outputTokens: 0,
      outcome: "failed",
      errorCode: "orphaned_reservation",
      needsReconciliation: true,
      providerCharge: e.amount,
    });
  }
}
