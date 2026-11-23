import { after } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/auth/guards";
import { startChat, type ClientEvent } from "@/server/chat/service";
import { autoTitle } from "@/server/chat/titles";
import { handler, parseJson } from "@/server/lib/http";
import { log } from "@/server/lib/logger";
import { rateLimit } from "@/server/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const content = z.string().trim().min(1, "Message is empty.").max(100_000, "Message is too long.");
const body = z.object({
  modelSlug: z.string().min(1).max(100),
  reasoning: z.boolean().default(false),
  action: z.discriminatedUnion("type", [
    z.object({ type: z.literal("send"), conversationId: z.uuid().optional(), content }),
    z.object({ type: z.literal("edit"), conversationId: z.uuid(), messageId: z.uuid(), content }),
    z.object({ type: z.literal("regenerate"), conversationId: z.uuid(), messageId: z.uuid() }),
  ]),
});

/**
 * POST /api/chat — start a generation. Responds with `text/event-stream`;
 * each event is `data: <ClientEvent JSON>\n\n`. Errors before streaming starts
 * are returned as JSON `{ error: { code, message } }` with an HTTP status.
 */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  rateLimit(`chat:${user.id}`, 20, 60_000);
  const input = await parseJson(req, body);
  const { events, conversation } = await startChat(user, input, req.signal);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (ev: ClientEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
        } catch {
          open = false; // client went away; keep draining so accounting completes
        }
      };
      try {
        for await (const ev of events) send(ev);
      } catch (err) {
        log.error("chat_stream_crash", { error: err });
      } finally {
        if (open) {
          try {
            controller.close();
          } catch {}
        }
      }
    },
  });

  if (conversation.titleSource === "default") {
    after(() => autoTitle(user, conversation.id).catch((err) => log.warn("auto_title_failed", { error: err })));
  }

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
});
