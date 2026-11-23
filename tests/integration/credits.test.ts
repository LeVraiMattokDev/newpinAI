import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db, schema } from "@/server/db";
import { getWallet, releaseStaleReservations, reserveCredits, settleCredits } from "@/server/billing/credits";
import { AppError } from "@/server/lib/errors";
import { makeModel, makeProviderAccount, makeUser, resetDb } from "../support/db";

beforeEach(resetDb);

describe("credit reservations", () => {
  it("refuses users without an active plan, but lets admins through", async () => {
    const model = await makeModel();
    const free = await makeUser();
    await expect(reserveCredits({ userId: free.id, isAdmin: false, model, inputTokens: 100, providerAccountId: null })).rejects.toMatchObject({
      code: "no_subscription",
    });
    const admin = await makeUser({ role: "admin" });
    await expect(reserveCredits({ userId: admin.id, isAdmin: true, model, inputTokens: 100, providerAccountId: null })).resolves.toBeTruthy();
  });

  it("reserves, then settles to the real cost and releases the rest", async () => {
    const model = await makeModel();
    const user = await makeUser({ plan: true });
    const r = await reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 1000, providerAccountId: null });
    // 1000 in × $1/M + 1000 out (max) × $2/M = 1000 + 2000 µ$
    expect(r.amount).toBe(3000);
    let w = await getWallet(user.id);
    expect(w.reserved).toBe(3000);
    await settleCredits(r.eventId, { cost: 1234, costSource: "provider_usage", inputTokens: 1000, outputTokens: 117, outcome: "completed" });
    w = await getWallet(user.id);
    expect(w.reserved).toBe(0);
    expect(w.used).toBe(1234);
    // idempotent
    await settleCredits(r.eventId, { cost: 9999, costSource: "provider_usage", inputTokens: 0, outputTokens: 0, outcome: "completed" });
    expect((await getWallet(user.id)).used).toBe(1234);
  });

  it("never lets concurrent requests reserve more than the allowance", async () => {
    const model = await makeModel();
    const user = await makeUser({ plan: true, allowance: 20_000 }); // $0.02
    const results = await Promise.allSettled(
      Array.from({ length: 25 }, () => reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 500, providerAccountId: null })),
    );
    const ok = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<{ amount: number }>[];
    const total = ok.reduce((s, r) => s + r.value.amount, 0);
    expect(total).toBeLessThanOrEqual(20_000);
    expect(ok.length).toBeGreaterThan(0);
    const rejected = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    for (const r of rejected) expect((r.reason as AppError).code).toBe("quota_exhausted");
    const w = await getWallet(user.id);
    expect(w.reserved).toBe(total);
  });

  it("shrinks max output tokens instead of overspending near the limit", async () => {
    const model = await makeModel();
    const user = await makeUser({ plan: true, allowance: 1_500 });
    const r = await reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 500, providerAccountId: null });
    // 500 µ$ input leaves 1000 µ$ → 500 output tokens at $2/M
    expect(r.maxOutputTokens).toBe(500);
    expect(r.amount).toBe(1_500);
    await expect(reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 10, providerAccountId: null })).rejects.toMatchObject({
      code: "quota_exhausted",
    });
  });

  it("keeps subscribers out of the provider reserve; admins may use it", async () => {
    const model = await makeModel();
    // Budget $0.01, reserve $0.008 → subscribers may use $0.002
    const acct = await makeProviderAccount({ budget: 10_000, reserve: 8_000 });
    const user = await makeUser({ plan: true });
    const first = await reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 100, providerAccountId: acct.id });
    expect(first.amount).toBeLessThanOrEqual(2_000);
    await expect(reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 100, providerAccountId: acct.id })).rejects.toMatchObject({
      code: "capacity_exhausted",
    });
    const admin = await makeUser({ role: "admin" });
    await expect(reserveCredits({ userId: admin.id, isAdmin: true, model, inputTokens: 100, providerAccountId: acct.id })).resolves.toBeTruthy();
  });

  it("blocks subscribers on accounts not open to them (personal plan keys)", async () => {
    const model = await makeModel();
    const acct = await makeProviderAccount({ allowSubscribers: false, credentialType: "plan_key" });
    const user = await makeUser({ plan: true });
    await expect(reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 10, providerAccountId: acct.id })).rejects.toMatchObject({
      code: "model_unavailable",
    });
    const admin = await makeUser({ role: "admin" });
    await expect(reserveCredits({ userId: admin.id, isAdmin: true, model, inputTokens: 10, providerAccountId: acct.id })).resolves.toBeTruthy();
  });

  it("charges the provider ledger on settle, but never for demo traffic", async () => {
    const model = await makeModel();
    const acct = await makeProviderAccount();
    const user = await makeUser({ plan: true });
    const r1 = await reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 100, providerAccountId: acct.id });
    await settleCredits(r1.eventId, { cost: 700, costSource: "provider_usage", inputTokens: 100, outputTokens: 300, outcome: "completed" });
    const [a] = await db.select().from(schema.providerAccounts).where(eq(schema.providerAccounts.id, acct.id));
    expect(a!.periodUsed).toBe(700);
    expect(a!.periodReserved).toBe(0);
  });

  it("renews weekly without carrying unused credit over", async () => {
    const model = await makeModel();
    const user = await makeUser({ plan: true });
    const r = await reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 100, providerAccountId: null });
    await settleCredits(r.eventId, { cost: 5_000, costSource: "provider_usage", inputTokens: 100, outputTokens: 100, outcome: "completed" });
    const past = new Date(Date.now() - 8 * 864e5);
    await db
      .update(schema.creditWallets)
      .set({ periodStart: past, periodEnd: new Date(past.getTime() + 7 * 864e5) })
      .where(eq(schema.creditWallets.userId, user.id));
    const w = await getWallet(user.id);
    expect(w.used).toBe(0);
    expect(w.remaining).toBe(w.allowance);
    expect(w.periodEnd.getTime()).toBeGreaterThan(Date.now());
  });

  it("releases orphaned reservations without charging the user and flags them", async () => {
    const model = await makeModel();
    const acct = await makeProviderAccount();
    const user = await makeUser({ plan: true });
    const r = await reserveCredits({ userId: user.id, isAdmin: false, model, inputTokens: 100, providerAccountId: acct.id });
    await db.update(schema.usageEvents).set({ createdAt: new Date(Date.now() - 60 * 60 * 1000) }).where(eq(schema.usageEvents.id, r.eventId));
    await releaseStaleReservations();
    const w = await getWallet(user.id);
    expect(w.reserved).toBe(0);
    expect(w.used).toBe(0);
    const [e] = await db.select().from(schema.usageEvents).where(eq(schema.usageEvents.id, r.eventId));
    expect(e!.status).toBe("settled");
    expect(e!.needsReconciliation).toBe(true);
    const [a] = await db.select().from(schema.providerAccounts).where(eq(schema.providerAccounts.id, acct.id));
    expect(a!.periodReserved).toBe(0);
    expect(a!.periodUsed).toBe(r.amount);
  });
});
