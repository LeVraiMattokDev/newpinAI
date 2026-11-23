import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { estimateInputTokens, reserveCredits, settleCredits } from "@/server/billing/credits";
import { log } from "@/server/lib/logger";
import { resolveRoute } from "@/server/providers/registry";
import { tokenCost } from "@/lib/money";
import type { SessionUser } from "@/server/auth/session";

/** Deterministic fallback: the first words of the first message. */
export function heuristicTitle(text: string): string {
  const clean = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`>$\[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "New conversation";
  const words = clean.split(" ").slice(0, 7).join(" ");
  const title = words.length > 60 ? `${words.slice(0, 57).trimEnd()}…` : words;
  return title.charAt(0).toUpperCase() + title.slice(1);
}

function sanitize(raw: string): string | null {
  const t = raw
    .split("\n")[0]!
    .replace(/^["'“”\s#*]+|["'“”\s.*]+$/g, "")
    .replace(/^title:\s*/i, "")
    .trim();
  if (t.length < 2 || t.length > 80) return null;
  return t;
}

/**
 * Generate a title after the first exchange. Uses the conversation's model in live
 * mode (a few tokens, charged to the user like any request, reasoning off) and the
 * heuristic in demo mode or on any failure. Never overrides a user-chosen title.
 */
export async function autoTitle(user: SessionUser, conversationId: string) {
  const [conv] = await db
    .select()
    .from(schema.conversations)
    .where(and(eq(schema.conversations.id, conversationId), eq(schema.conversations.userId, user.id)));
  if (!conv || conv.titleSource !== "default") return;
  const msgs = await db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, conversationId))
    .orderBy(asc(schema.messages.position))
    .limit(2);
  const first = msgs.find((m) => m.role === "user");
  if (!first) return;
  let title = heuristicTitle(first.content);

  try {
    const route = await resolveRoute(conv.modelSlug, user);
    if (!route.isDemo) {
      const prompt = first.content.slice(0, 2000);
      const messages = [
        { role: "system" as const, content: "Write a short title (3 to 6 words) for a conversation that starts with the user's message. Reply with the title only, no quotes, no trailing punctuation." },
        { role: "user" as const, content: prompt },
      ];
      const inputTokens = estimateInputTokens(messages.map((m) => m.content));
      const reservation = await reserveCredits({
        userId: user.id,
        isAdmin: user.role === "admin",
        model: route.model,
        inputTokens,
        requestedMaxTokens: 300, // room for models that always think before answering
        providerAccountId: route.account?.id ?? null,
        conversationId,
        kind: "title",
      });
      let text = "";
      let usage: { inputTokens: number; outputTokens: number } | null = null;
      try {
        for await (const ev of route.provider.stream({
          providerModelId: route.model.providerModelId,
          messages,
          maxTokens: reservation.maxOutputTokens,
          reasoningEffort: route.model.reasoning.off,
          temperature: 0.3,
          signal: AbortSignal.timeout(20_000),
        })) {
          if (ev.type === "text") text += ev.text;
          if (ev.type === "usage") usage = ev;
        }
      } finally {
        const inT = usage?.inputTokens ?? (text ? inputTokens : 0);
        const outT = usage?.outputTokens ?? Math.ceil(text.length / 4);
        await settleCredits(reservation.eventId, {
          cost: tokenCost(inT, route.model.inputPrice) + tokenCost(outT, route.model.outputPrice),
          costSource: usage ? "provider_usage" : "estimated",
          inputTokens: inT,
          outputTokens: outT,
          outcome: text ? "completed" : "failed",
        });
      }
      title = sanitize(text) ?? title;
    }
  } catch (err) {
    log.info("auto_title_fallback", { reason: err instanceof Error ? err.message : "unknown" });
  }

  await db
    .update(schema.conversations)
    .set({ title, titleSource: "auto" })
    .where(and(eq(schema.conversations.id, conversationId), eq(schema.conversations.titleSource, "default")));
}
