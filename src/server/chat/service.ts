import "server-only";
import { and, asc, eq, gt, gte, max } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { estimateInputTokens, reserveCredits, settleCredits, type Reservation } from "@/server/billing/credits";
import { AppError } from "@/server/lib/errors";
import { log } from "@/server/lib/logger";
import { ProviderError, type ProviderMessage, type StreamEvent } from "@/server/providers/types";
import { resolveRoute, type Route } from "@/server/providers/registry";
import { recordProviderError } from "@/server/providers/health";
import { tokenCost } from "@/lib/money";
import type { SessionUser } from "@/server/auth/session";

/** Approximate context budget we send upstream (tokens); older turns are dropped beyond it. */
const CONTEXT_TOKEN_BUDGET = 128_000;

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

// In-flight generations, so an explicit "stop" request can abort them.
const inflight = new Map<string, { userId: string; controller: AbortController }>();

export function stopGeneration(userId: string, assistantMessageId: string): boolean {
  const entry = inflight.get(assistantMessageId);
  if (!entry || entry.userId !== userId) return false;
  entry.controller.abort(new DOMException("Stopped by user", "AbortError"));
  return true;
}

async function loadOwnedConversation(userId: string, conversationId: string) {
  const [c] = await db
    .select()
    .from(schema.conversations)
    .where(and(eq(schema.conversations.id, conversationId), eq(schema.conversations.userId, userId)))
    .limit(1);
  if (!c) throw new AppError("not_found", "Conversation not found.");
  return c;
}

function systemPrompt(route: Route): string {
  const today = new Date().toISOString().slice(0, 10);
  return [
    `You are a helpful assistant, running as ${route.model.displayName} inside PinAI. Today's date is ${today}.`,
    "Answer clearly and directly. Use Markdown when it helps: headings for long answers, lists, tables, fenced code blocks with a language tag.",
    "Write mathematics in LaTeX: inline with $...$ and display with $$...$$.",
  ].join("\n");
}

/** Prepare the conversation (apply send/edit/regenerate) and return the context to send. */
async function prepare(user: SessionUser, req: ChatRequest) {
  const a = req.action;
  let conversation: schema.Conversation;
  let userMessage: schema.Message;

  if (a.type === "send") {
    if (a.conversationId) conversation = await loadOwnedConversation(user.id, a.conversationId);
    else {
      [conversation] = await db
        .insert(schema.conversations)
        .values({ userId: user.id, modelSlug: req.modelSlug, title: "New conversation" })
        .returning();
    }
    const [{ last }] = (await db
      .select({ last: max(schema.messages.position) })
      .from(schema.messages)
      .where(eq(schema.messages.conversationId, conversation!.id))) as [{ last: number | null }];
    [userMessage] = await db
      .insert(schema.messages)
      .values({ conversationId: conversation!.id, position: (last ?? -1) + 1, role: "user", content: a.content })
      .returning();
  } else {
    conversation = await loadOwnedConversation(user.id, a.conversationId);
    const [target] = await db
      .select()
      .from(schema.messages)
      .where(and(eq(schema.messages.id, a.messageId), eq(schema.messages.conversationId, conversation.id)))
      .limit(1);
    if (!target) throw new AppError("not_found", "Message not found.");
    if (a.type === "edit") {
      if (target.role !== "user") throw new AppError("invalid_input", "Only your own messages can be edited.");
      await db.transaction(async (tx) => {
        await tx
          .delete(schema.messages)
          .where(and(eq(schema.messages.conversationId, conversation.id), gt(schema.messages.position, target.position)));
        await tx.update(schema.messages).set({ content: a.content }).where(eq(schema.messages.id, target.id));
      });
      userMessage = { ...target, content: a.content };
    } else {
      if (target.role !== "assistant") throw new AppError("invalid_input", "Only replies can be regenerated.");
      await db
        .delete(schema.messages)
        .where(and(eq(schema.messages.conversationId, conversation.id), gte(schema.messages.position, target.position)));
      const users = await db
        .select()
        .from(schema.messages)
        .where(and(eq(schema.messages.conversationId, conversation.id), eq(schema.messages.role, "user")))
        .orderBy(asc(schema.messages.position));
      const lastUser = users.at(-1);
      if (!lastUser) throw new AppError("invalid_input", "Nothing to regenerate.");
      userMessage = lastUser;
    }
  }

  if (conversation!.modelSlug !== req.modelSlug) {
    await db.update(schema.conversations).set({ modelSlug: req.modelSlug }).where(eq(schema.conversations.id, conversation!.id));
  }

  const history = await db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, conversation!.id))
    .orderBy(asc(schema.messages.position));
  return { conversation: conversation!, userMessage: userMessage!, history };
}

function buildContext(route: Route, history: schema.Message[]): ProviderMessage[] {
  const usable = history.filter((m) => m.role === "user" || (m.status !== "error" && m.content.trim().length > 0));
  // Keep the most recent turns that fit the context budget.
  const kept: schema.Message[] = [];
  let tokens = 0;
  for (let i = usable.length - 1; i >= 0; i--) {
    const t = Math.ceil(usable[i]!.content.length / 3) + 8;
    if (kept.length > 0 && tokens + t > CONTEXT_TOKEN_BUDGET) break;
    tokens += t;
    kept.unshift(usable[i]!);
  }
  // A conversation must not start with an assistant turn.
  while (kept[0]?.role === "assistant") kept.shift();
  return [{ role: "system", content: systemPrompt(route) }, ...kept.map((m) => ({ role: m.role, content: m.content }))];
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
 */
export async function startChat(user: SessionUser, req: ChatRequest, clientSignal: AbortSignal) {
  const route = await resolveRoute(req.modelSlug, user);
  const prepared = await prepare(user, req);
  const context = buildContext(route, prepared.history);
  const inputEstimate = estimateInputTokens(context.map((m) => m.content));

  // If this throws (no plan, quota, capacity), the user's message stays so they can retry; nothing is charged.
  const reservation: Reservation = await reserveCredits({
      userId: user.id,
      isAdmin: user.role === "admin",
      model: route.model,
      inputTokens: inputEstimate,
      providerAccountId: route.account?.id ?? null,
    conversationId: prepared.conversation.id,
  });

  const lastPosition = prepared.history.at(-1)?.position ?? prepared.userMessage.position;
  const [assistant] = await db
    .insert(schema.messages)
    .values({
      conversationId: prepared.conversation.id,
      position: lastPosition + 1,
      role: "assistant",
      status: "streaming",
      modelSlug: route.model.slug,
      isDemo: route.isDemo,
    })
    .returning();

  const controller = new AbortController();
  inflight.set(assistant!.id, { userId: user.id, controller });
  const onClientAbort = () => controller.abort(new DOMException("Client disconnected", "AbortError"));
  clientSignal.addEventListener("abort", onClientAbort, { once: true });

  const reasoningEffort = req.reasoning ? route.model.reasoning.on : route.model.reasoning.off;
  const started = Date.now();

  async function* run(): AsyncGenerator<ClientEvent> {
    yield {
      type: "meta",
      conversationId: prepared.conversation.id,
      conversationTitle: prepared.conversation.title,
      userMessageId: prepared.userMessage.id,
      assistantMessageId: assistant!.id,
      modelSlug: route.model.slug,
      isDemo: route.isDemo,
    };
    let text = "";
    let reasoning = "";
    let usage: { inputTokens: number; outputTokens: number } | null = null;
    let status: "complete" | "stopped" | "error" = "complete";
    let errorInfo: { code: string; message: string } | null = null;
    let lastFlush = Date.now();

    try {
      const stream: AsyncGenerator<StreamEvent> = route.provider.stream({
        providerModelId: route.model.providerModelId,
        messages: context,
        maxTokens: reservation.maxOutputTokens,
        reasoningEffort,
        signal: controller.signal,
      });
      for await (const ev of stream) {
        if (ev.type === "text") {
          text += ev.text;
          yield ev;
        } else if (ev.type === "reasoning") {
          reasoning += ev.text;
          yield ev;
        } else if (ev.type === "usage") {
          usage = { inputTokens: ev.inputTokens, outputTokens: ev.outputTokens };
        }
        // Persist partial output periodically so a crash loses little.
        if (Date.now() - lastFlush > 2000) {
          lastFlush = Date.now();
          await db.update(schema.messages).set({ content: text, reasoning: reasoning || null }).where(eq(schema.messages.id, assistant!.id));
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
    } finally {
      inflight.delete(assistant!.id);
      clientSignal.removeEventListener("abort", onClientAbort);
    }

    // ── Settle credits from real usage when the provider reported it. ──
    const hasOutput = text.length > 0 || reasoning.length > 0;
    let inputTokens = usage?.inputTokens ?? 0;
    let outputTokens = usage?.outputTokens ?? 0;
    let costSource: "provider_usage" | "estimated" | "demo" = route.isDemo ? "demo" : "provider_usage";
    if (!usage) {
      if (hasOutput || status === "stopped") {
        // Provider bills generated tokens even when we stop early: estimate and flag for reconciliation.
        inputTokens = inputEstimate;
        outputTokens = Math.ceil((text.length + reasoning.length) / 4);
        if (!route.isDemo) costSource = "estimated";
      } else {
        // Request rejected before generation — nothing billed.
        inputTokens = 0;
        outputTokens = 0;
      }
    }
    const cost = tokenCost(inputTokens, route.model.inputPrice) + tokenCost(outputTokens, route.model.outputPrice);
    const durationMs = Date.now() - started;

    await db
      .update(schema.messages)
      .set({
        content: text,
        reasoning: reasoning || null,
        status,
        errorCode: errorInfo?.code ?? null,
        inputTokens,
        outputTokens,
        cost,
        durationMs,
      })
      .where(eq(schema.messages.id, assistant!.id));
    await db.update(schema.conversations).set({ updatedAt: new Date() }).where(eq(schema.conversations.id, prepared.conversation.id));
    await settleCredits(reservation.eventId, {
      cost,
      costSource,
      inputTokens,
      outputTokens,
      outcome: status === "complete" ? "completed" : status === "stopped" ? "stopped" : "failed",
      errorCode: errorInfo?.code ?? null,
      messageId: assistant!.id,
    });

    yield {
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

  return { events: run(), conversation: prepared.conversation, route, userMessage: prepared.userMessage };
}
