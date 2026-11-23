import "server-only";
import { and, asc, eq, gt, gte, max, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import {
  estimateInputTokens,
  estimateTokens,
  heartbeat,
  releaseReservation,
  reserveCredits,
  settleCredits,
  type Reservation,
} from "@/server/billing/credits";
import { AppError } from "@/server/lib/errors";
import { log } from "@/server/lib/logger";
import { ProviderError, type ProviderMessage, type StreamEvent } from "@/server/providers/types";
import { resolveRoute, type Route } from "@/server/providers/registry";
import { recordProviderError } from "@/server/providers/health";
import { tokenCost } from "@/lib/money";
import type { SessionUser } from "@/server/auth/session";

/** Upper bound for the context we send upstream (tokens); older turns are dropped beyond it. */
const CONTEXT_TOKEN_CAP = 128_000;
const FLUSH_MS = 2000;

export type ChatAction =
  | { type: "send"; conversationId?: string; content: string }
  | { type: "edit"; conversationId: string; messageId: string; content: string }
  | { type: "regenerate"; conversationId: string; messageId: string };

export type ChatRequest = { action: ChatAction; modelSlug: string; reasoning: boolean };

/** Events sent to the browser over SSE. */
export type ClientEvent =
  | {
      type: "meta";
      conversationId: string;
      conversationTitle: string;
      userMessageId: string;
      assistantMessageId: string;
      modelSlug: string;
      isDemo: boolean;
    }
  | { type: "reasoning"; text: string }
  | { type: "text"; text: string }
  | {
      type: "done";
      status: "complete" | "stopped" | "error";
      inputTokens: number;
      outputTokens: number;
      cost: number;
      costEstimated: boolean;
      durationMs: number;
      errorCode?: string;
      errorMessage?: string;
    };

// ─── In-flight generations (single process; see docs for multi-instance) ────

type Inflight = { userId: string; conversationId: string; controller: AbortController };
// Kept on globalThis: route handlers can be bundled separately, and must share this state.
const g = globalThis as unknown as { __pinaiInflight?: Map<string, Inflight>; __pinaiBusy?: Set<string> };
const inflight = (g.__pinaiInflight ??= new Map<string, Inflight>()); // by assistant message id
const busyConversations = (g.__pinaiBusy ??= new Set<string>());

export function stopGeneration(userId: string, assistantMessageId: string): boolean {
  const entry = inflight.get(assistantMessageId);
  if (!entry || entry.userId !== userId) return false;
  entry.controller.abort(new DOMException("Stopped by user", "AbortError"));
  return true;
}

/** Abort any generation running in a conversation (used before deleting it). */
export function abortConversation(userId: string, conversationId: string) {
  for (const entry of inflight.values()) {
    if (entry.userId === userId && entry.conversationId === conversationId) {
      entry.controller.abort(new DOMException("Conversation deleted", "AbortError"));
    }
  }
}

// ─── Planning (read-only) ───────────────────────────────────────────────────

async function loadOwnedConversation(userId: string, conversationId: string) {
  const [c] = await db
    .select()
    .from(schema.conversations)
    .where(and(eq(schema.conversations.id, conversationId), eq(schema.conversations.userId, userId)))
    .limit(1);
  if (!c) throw new AppError("not_found", "Conversation not found.");
  return c;
}

type Plan = {
  conversation: schema.Conversation | null;
  /** History as it will be after the action, used to build the context. */
  nextHistory: { role: "user" | "assistant"; content: string; status: schema.Message["status"] }[];
  action: ChatAction;
  target: schema.Message | null;
};

/**
 * Work out what the conversation will look like after the action WITHOUT writing
 * anything, so credits can be reserved first. Nothing changes if the reservation fails.
 */
async function plan(user: SessionUser, req: ChatRequest): Promise<Plan> {
  const a = req.action;
  const conversationId = a.type === "send" ? a.conversationId : a.conversationId;
  if (!conversationId) {
    return { conversation: null, nextHistory: [{ role: "user", content: a.type === "send" ? a.content : "", status: "complete" }], action: a, target: null };
  }
  const conversation = await loadOwnedConversation(user.id, conversationId);
  if (busyConversations.has(conversation.id)) {
    throw new AppError("conflict", "A reply is still being generated in this conversation. Stop it or wait for it to finish.");
  }
  const history = await db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, conversation.id))
    .orderBy(asc(schema.messages.position));
  const simple = (m: schema.Message) => ({ role: m.role, content: m.content, status: m.status });

  if (a.type === "send") {
    return { conversation, nextHistory: [...history.map(simple), { role: "user", content: a.content, status: "complete" }], action: a, target: null };
  }
  const target = history.find((m) => m.id === a.messageId);
  if (!target) throw new AppError("not_found", "Message not found.");
  if (a.type === "edit") {
    if (target.role !== "user") throw new AppError("invalid_input", "Only your own messages can be edited.");
    const kept = history.filter((m) => m.position < target.position).map(simple);
    return { conversation, nextHistory: [...kept, { role: "user", content: a.content, status: "complete" }], action: a, target };
  }
  if (target.role !== "assistant") throw new AppError("invalid_input", "Only replies can be regenerated.");
  const kept = history.filter((m) => m.position < target.position);
  if (!kept.some((m) => m.role === "user")) throw new AppError("invalid_input", "Nothing to regenerate.");
  return { conversation, nextHistory: kept.map(simple), action: a, target };
}

function systemPrompt(route: Route): string {
  const today = new Date().toISOString().slice(0, 10);
  return [
    `You are a helpful assistant, running as ${route.model.displayName} inside PinAI. Today's date is ${today}.`,
    "Answer clearly and directly. Use Markdown when it helps: headings for long answers, lists, tables, fenced code blocks with a language tag.",
    "Write mathematics in LaTeX: inline with $...$ and display with $$...$$.",
  ].join("\n");
}

function buildContext(route: Route, history: Plan["nextHistory"]): ProviderMessage[] {
  const budget = Math.min(CONTEXT_TOKEN_CAP, Math.floor(route.model.contextWindow * 0.8) - route.model.maxOutputTokens);
  const usable = history.filter((m) => m.role === "user" || (m.status !== "error" && m.content.trim().length > 0));
  const kept: typeof usable = [];
  let tokens = 0;
  for (let i = usable.length - 1; i >= 0; i--) {
    const t = estimateTokens(usable[i]!.content) + 8;
    if (kept.length > 0 && tokens + t > budget) break;
    tokens += t;
    kept.unshift(usable[i]!);
  }
  while (kept[0]?.role === "assistant") kept.shift();
  return [{ role: "system", content: systemPrompt(route) }, ...kept.map((m) => ({ role: m.role, content: m.content }))];
}

// ─── Commit (writes, under a per-conversation lock) ─────────────────────────

async function commit(user: SessionUser, req: ChatRequest, p: Plan, route: Route) {
  return db.transaction(async (tx) => {
    let conversation = p.conversation;
    if (!conversation) {
      [conversation] = await tx.insert(schema.conversations).values({ userId: user.id, modelSlug: req.modelSlug, title: "New conversation" }).returning();
    }
    const convId = conversation!.id;
    // Serialize writers on this conversation (positions are unique per conversation).
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${convId}, 7))`);
    const a = p.action;
    let userMessage: schema.Message;
    if (a.type === "send") {
      const [{ last }] = (await tx
        .select({ last: max(schema.messages.position) })
        .from(schema.messages)
        .where(eq(schema.messages.conversationId, convId))) as [{ last: number | null }];
      [userMessage] = (await tx
        .insert(schema.messages)
        .values({ conversationId: convId, position: (last ?? -1) + 1, role: "user", content: a.content })
        .returning()) as [schema.Message];
    } else if (a.type === "edit") {
      const target = p.target!;
      await tx.delete(schema.messages).where(and(eq(schema.messages.conversationId, convId), gt(schema.messages.position, target.position)));
      const [updated] = await tx.update(schema.messages).set({ content: a.content }).where(eq(schema.messages.id, target.id)).returning();
      if (!updated) throw new AppError("not_found", "Message not found.");
      userMessage = updated;
    } else {
      const target = p.target!;
      await tx.delete(schema.messages).where(and(eq(schema.messages.conversationId, convId), gte(schema.messages.position, target.position)));
      const [lastUser] = await tx
        .select()
        .from(schema.messages)
        .where(and(eq(schema.messages.conversationId, convId), eq(schema.messages.role, "user")))
        .orderBy(sql`${schema.messages.position} desc`)
        .limit(1);
      if (!lastUser) throw new AppError("invalid_input", "Nothing to regenerate.");
      userMessage = lastUser;
    }
    const [{ last }] = (await tx
      .select({ last: max(schema.messages.position) })
      .from(schema.messages)
      .where(eq(schema.messages.conversationId, convId))) as [{ last: number | null }];
    const [assistant] = await tx
      .insert(schema.messages)
      .values({
        conversationId: convId,
        position: (last ?? -1) + 1,
        role: "assistant",
        status: "streaming",
        modelSlug: route.model.slug,
        isDemo: route.isDemo,
      })
      .returning();
    await tx.update(schema.conversations).set({ modelSlug: req.modelSlug, updatedAt: new Date() }).where(eq(schema.conversations.id, convId));
    return { conversation: conversation!, userMessage, assistant: assistant! };
  });
}

function userFacingProviderError(err: ProviderError): { code: string; message: string } {
  switch (err.code) {
    case "rate_limited":
      return { code: "provider_rate_limited", message: "The model provider is busy right now. Please retry in a moment." };
    case "auth":
      return { code: "provider_auth", message: "The model provider connection needs attention. The PinAI team has been notified." };
    case "budget_exhausted":
      return { code: "capacity_exhausted", message: "PinAI has reached its provider capacity for this period. Please try again later." };
    case "model_not_found":
      return { code: "model_unavailable", message: "This model is temporarily unavailable." };
    case "bad_request":
      return { code: "provider_error", message: "The provider rejected this request. Try a shorter message or start a new conversation." };
    default:
      return { code: "provider_unavailable", message: "The model provider is unavailable. Please retry shortly." };
  }
}

/**
 * Run one generation end to end and stream ClientEvents. All credit accounting
 * happens here on the server; nothing sent by the client is trusted for cost.
 * Order: plan (read-only) → reserve credits → commit writes → stream → settle.
 */
export async function startChat(user: SessionUser, req: ChatRequest, clientSignal: AbortSignal) {
  const route = await resolveRoute(req.modelSlug, user);
  const p = await plan(user, req);
  const context = buildContext(route, p.nextHistory);
  const inputEstimate = estimateInputTokens(context.map((m) => m.content));

  // Throws (no plan, quota, capacity…) before anything is written.
  const reservation: Reservation = await reserveCredits({
    userId: user.id,
    isAdmin: user.role === "admin",
    model: route.model,
    inputTokens: inputEstimate,
    providerAccountId: route.account?.id ?? null,
    conversationId: p.conversation?.id,
  });

  let committed: Awaited<ReturnType<typeof commit>>;
  try {
    if (p.conversation) {
      if (busyConversations.has(p.conversation.id)) throw new AppError("conflict", "A reply is still being generated in this conversation.");
      busyConversations.add(p.conversation.id);
    }
    committed = await commit(user, req, p, route);
    busyConversations.add(committed.conversation.id);
  } catch (err) {
    if (p.conversation) busyConversations.delete(p.conversation.id);
    await releaseReservation(reservation.eventId, "commit_failed").catch((e) => log.error("release_failed", { error: e }));
    throw err;
  }
  const { conversation, userMessage, assistant } = committed;
  if (!p.conversation) {
    await db.update(schema.usageEvents).set({ conversationId: conversation.id }).where(eq(schema.usageEvents.id, reservation.eventId));
  }

  const controller = new AbortController();
  inflight.set(assistant.id, { userId: user.id, conversationId: conversation.id, controller });
  const onClientAbort = () => controller.abort(new DOMException("Client disconnected", "AbortError"));
  clientSignal.addEventListener("abort", onClientAbort, { once: true });

  const reasoningEffort = req.reasoning ? route.model.reasoning.on : route.model.reasoning.off;
  const started = Date.now();

  async function* run(): AsyncGenerator<ClientEvent> {
    let text = "";
    let reasoning = "";
    let usage: { inputTokens: number; outputTokens: number } | null = null;
    let status: "complete" | "stopped" | "error" = "complete";
    let errorInfo: { code: string; message: string } | null = null;
    let reachedProvider = false;
    let lastFlush = Date.now();
    let doneEvent: ClientEvent | null = null;

    try {
      yield {
        type: "meta",
        conversationId: conversation.id,
        conversationTitle: conversation.title,
        userMessageId: userMessage.id,
        assistantMessageId: assistant.id,
        modelSlug: route.model.slug,
        isDemo: route.isDemo,
      };
      try {
        const stream: AsyncGenerator<StreamEvent> = route.provider.stream({
          providerModelId: route.model.providerModelId,
          messages: context,
          maxTokens: reservation.maxOutputTokens,
          reasoningEffort,
          signal: controller.signal,
        });
        for await (const ev of stream) {
          reachedProvider = true;
          if (ev.type === "text") {
            text += ev.text;
            yield ev;
          } else if (ev.type === "reasoning") {
            reasoning += ev.text;
            yield ev;
          } else if (ev.type === "usage") {
            usage = { inputTokens: ev.inputTokens, outputTokens: ev.outputTokens };
          }
          if (Date.now() - lastFlush > FLUSH_MS) {
            lastFlush = Date.now();
            // Persist partial output and keep the reservation alive; failures here must not kill the stream.
            await Promise.all([
              db.update(schema.messages).set({ content: text, reasoning: reasoning || null }).where(eq(schema.messages.id, assistant.id)),
              heartbeat(reservation.eventId),
            ]).catch((e) => log.warn("flush_failed", { error: e }));
          }
        }
      } catch (err) {
        if (controller.signal.aborted) {
          status = "stopped";
        } else if (err instanceof ProviderError) {
          status = "error";
          errorInfo = userFacingProviderError(err);
          await recordProviderError(route.account?.id ?? null, route.model.slug, err);
        } else {
          status = "error";
          errorInfo = { code: "internal", message: "The reply failed unexpectedly. Please retry." };
          log.error("chat_stream_failed", { error: err, model: route.model.slug });
        }
      }
    } finally {
      inflight.delete(assistant.id);
      busyConversations.delete(conversation.id);
      clientSignal.removeEventListener("abort", onClientAbort);

      // ── Settle credits (always runs, even if the consumer stopped iterating). ──
      const hasOutput = text.length > 0 || reasoning.length > 0;
      let inputTokens = usage?.inputTokens ?? 0;
      let outputTokens = usage?.outputTokens ?? 0;
      let costSource: "provider_usage" | "estimated" | "demo" = route.isDemo ? "demo" : "provider_usage";
      if (!usage && (hasOutput || (reachedProvider && status === "stopped"))) {
        // The provider bills generated tokens even when we stop early: estimate and flag.
        inputTokens = inputEstimate;
        outputTokens = estimateTokens(text) + estimateTokens(reasoning);
        if (!route.isDemo) costSource = "estimated";
      }
      const cost = tokenCost(inputTokens, route.model.inputPrice) + tokenCost(outputTokens, route.model.outputPrice);
      const durationMs = Date.now() - started;
      try {
        await db
          .update(schema.messages)
          .set({ content: text, reasoning: reasoning || null, status, errorCode: errorInfo?.code ?? null, inputTokens, outputTokens, cost, durationMs })
          .where(eq(schema.messages.id, assistant.id));
        await db.update(schema.conversations).set({ updatedAt: new Date() }).where(eq(schema.conversations.id, conversation.id));
      } catch (e) {
        log.warn("finalize_message_failed", { error: e });
      }
      try {
        if (cost === 0 && !hasOutput && !usage) {
          await releaseReservation(reservation.eventId, errorInfo?.code ?? (status === "stopped" ? "stopped_before_output" : "no_output"));
        } else {
          await settleCredits(reservation.eventId, {
            cost,
            costSource,
            inputTokens,
            outputTokens,
            outcome: status === "complete" ? "completed" : status === "stopped" ? "stopped" : "failed",
            errorCode: errorInfo?.code ?? null,
            messageId: assistant.id,
          });
        }
      } catch (e) {
        // The stale sweeper will release it; the event stays flagged for reconciliation.
        log.error("settlement_failed", { error: e, eventId: reservation.eventId });
      }
      doneEvent = {
        type: "done",
        status,
        inputTokens,
        outputTokens,
        cost,
        costEstimated: costSource === "estimated",
        durationMs,
        errorCode: errorInfo?.code,
        errorMessage: errorInfo?.message,
      };
    }
    if (doneEvent) yield doneEvent;
  }

  return { events: run(), conversation, route, userMessage };
}
