import "server-only";
import { and, desc, eq, gte, sql, sum } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { getWallet } from "./credits";

export async function getSubscription(userId: string) {
  const [sub] = await db
    .select()
    .from(schema.subscriptions)
    .where(eq(schema.subscriptions.userId, userId))
    .orderBy(desc(schema.subscriptions.createdAt))
    .limit(1);
  return sub ?? null;
}

/** Everything the Usage page needs, computed server-side from the ledger. */
export async function getUsageSummary(userId: string) {
  const wallet = await getWallet(userId);
  const sub = await getSubscription(userId);

  const byModel = await db
    .select({
      modelSlug: schema.usageEvents.modelSlug,
      cost: sum(schema.usageEvents.cost).mapWith(Number),
      inputTokens: sum(schema.usageEvents.inputTokens).mapWith(Number),
      outputTokens: sum(schema.usageEvents.outputTokens).mapWith(Number),
      requests: sql<number>`count(*)`.mapWith(Number),
    })
    .from(schema.usageEvents)
    .where(
      and(eq(schema.usageEvents.userId, userId), eq(schema.usageEvents.status, "settled"), gte(schema.usageEvents.walletPeriodStart, wallet.periodStart)),
    )
    .groupBy(schema.usageEvents.modelSlug);

  const since = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000);
  const daily = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${schema.usageEvents.createdAt} at time zone 'UTC'), 'YYYY-MM-DD')`,
      cost: sum(schema.usageEvents.cost).mapWith(Number),
      requests: sql<number>`count(*)`.mapWith(Number),
    })
    .from(schema.usageEvents)
    .where(and(eq(schema.usageEvents.userId, userId), eq(schema.usageEvents.status, "settled"), gte(schema.usageEvents.createdAt, since)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const history = await db
    .select({
      id: schema.usageEvents.id,
      createdAt: schema.usageEvents.createdAt,
      modelSlug: schema.usageEvents.modelSlug,
      kind: schema.usageEvents.kind,
      status: schema.usageEvents.status,
      outcome: schema.usageEvents.outcome,
      costSource: schema.usageEvents.costSource,
      cost: schema.usageEvents.cost,
      reservedAmount: schema.usageEvents.reservedAmount,
      inputTokens: schema.usageEvents.inputTokens,
      outputTokens: schema.usageEvents.outputTokens,
      conversationId: schema.usageEvents.conversationId,
    })
    .from(schema.usageEvents)
    .where(eq(schema.usageEvents.userId, userId))
    .orderBy(desc(schema.usageEvents.createdAt))
    .limit(100);

  return {
    wallet: {
      ...wallet,
      periodStart: wallet.periodStart.toISOString(),
      periodEnd: wallet.periodEnd.toISOString(),
    },
    subscription: sub
      ? {
          status: sub.status,
          plan: sub.plan,
          source: sub.source,
          startedAt: sub.startedAt.toISOString(),
          canceledAt: sub.canceledAt?.toISOString() ?? null,
        }
      : null,
    byModel,
    daily,
    history: history.map((h) => ({ ...h, createdAt: h.createdAt.toISOString() })),
  };
}
export type UsageSummary = Awaited<ReturnType<typeof getUsageSummary>>;
