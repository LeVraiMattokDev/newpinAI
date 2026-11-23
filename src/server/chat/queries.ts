import "server-only";
import { and, asc, desc, eq, ilike, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { AppError } from "@/server/lib/errors";

export type ConversationSummary = {
  id: string;
  title: string;
  modelSlug: string;
  pinned: boolean;
  updatedAt: string;
};

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** List the caller's conversations, newest first; optional search over titles and message text. */
export async function listConversations(userId: string, opts: { q?: string; before?: string; limit?: number } = {}) {
  const limit = Math.min(opts.limit ?? 50, 100);
  const conds = [eq(schema.conversations.userId, userId)];
  if (opts.before) conds.push(lt(schema.conversations.updatedAt, new Date(opts.before)));
  if (opts.q?.trim()) {
    const pattern = `%${escapeLike(opts.q.trim())}%`;
    conds.push(
      or(
        ilike(schema.conversations.title, pattern),
        sql`exists (select 1 from ${schema.messages} m where m.conversation_id = ${schema.conversations.id} and m.content ilike ${pattern})`,
      )!,
    );
  }
  const rows = await db
    .select({
      id: schema.conversations.id,
      title: schema.conversations.title,
      modelSlug: schema.conversations.modelSlug,
      pinned: schema.conversations.pinned,
      updatedAt: schema.conversations.updatedAt,
    })
    .from(schema.conversations)
    .where(and(...conds))
    .orderBy(desc(schema.conversations.pinned), desc(schema.conversations.updatedAt))
    .limit(limit + 1);
  const items: ConversationSummary[] = rows.slice(0, limit).map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }));
  return { items, hasMore: rows.length > limit };
}

export type MessageDTO = {
  id: string;
  position: number;
  role: "user" | "assistant";
  content: string;
  reasoning: string | null;
  modelSlug: string | null;
  status: "complete" | "streaming" | "stopped" | "error";
  errorCode: string | null;
  isDemo: boolean;
  inputTokens: number | null;
  outputTokens: number | null;
  cost: number | null;
  durationMs: number | null;
  /** True when the cost was estimated because the provider did not report usage. */
  costEstimated: boolean;
  createdAt: string;
};

const STALE_STREAM_MS = 15 * 60 * 1000;

export async function getConversation(userId: string, id: string) {
  const [conv] = await db
    .select()
    .from(schema.conversations)
    .where(and(eq(schema.conversations.id, id), eq(schema.conversations.userId, userId)))
    .limit(1);
  if (!conv) throw new AppError("not_found", "Conversation not found.");
  const msgs = await db.select().from(schema.messages).where(eq(schema.messages.conversationId, id)).orderBy(asc(schema.messages.position));
  const estimated = new Set(
    (
      await db
        .select({ messageId: schema.usageEvents.messageId })
        .from(schema.usageEvents)
        .where(and(eq(schema.usageEvents.conversationId, id), eq(schema.usageEvents.costSource, "estimated")))
    ).map((r) => r.messageId),
  );
  const messages: MessageDTO[] = msgs.map((m) => ({
    id: m.id,
    position: m.position,
    role: m.role,
    content: m.content,
    reasoning: m.reasoning,
    modelSlug: m.modelSlug,
    // A message left "streaming" by a crashed process is shown as interrupted.
    status: m.status === "streaming" && Date.now() - m.createdAt.getTime() > STALE_STREAM_MS ? "error" : m.status,
    errorCode: m.errorCode,
    isDemo: m.isDemo,
    inputTokens: m.inputTokens,
    outputTokens: m.outputTokens,
    cost: m.cost,
    durationMs: m.durationMs,
    costEstimated: estimated.has(m.id),
    createdAt: m.createdAt.toISOString(),
  }));
  return {
    conversation: {
      id: conv.id,
      title: conv.title,
      modelSlug: conv.modelSlug,
      pinned: conv.pinned,
      createdAt: conv.createdAt.toISOString(),
      updatedAt: conv.updatedAt.toISOString(),
    },
    messages,
  };
}

export async function updateConversation(userId: string, id: string, patch: { title?: string; pinned?: boolean }) {
  const set: Partial<typeof schema.conversations.$inferInsert> = {};
  if (patch.title !== undefined) {
    set.title = patch.title;
    set.titleSource = "user";
  }
  if (patch.pinned !== undefined) set.pinned = patch.pinned;
  const [row] = await db
    .update(schema.conversations)
    .set(set)
    .where(and(eq(schema.conversations.id, id), eq(schema.conversations.userId, userId)))
    .returning({ id: schema.conversations.id });
  if (!row) throw new AppError("not_found", "Conversation not found.");
}

export async function deleteConversation(userId: string, id: string) {
  const [row] = await db
    .delete(schema.conversations)
    .where(and(eq(schema.conversations.id, id), eq(schema.conversations.userId, userId)))
    .returning({ id: schema.conversations.id });
  if (!row) throw new AppError("not_found", "Conversation not found.");
}
