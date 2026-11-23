import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/auth/guards";
import { deleteConversation, getConversation, updateConversation } from "@/server/chat/queries";
import { abortConversation } from "@/server/chat/service";
import { handler, parseJson } from "@/server/lib/http";

type Ctx = { params: Promise<{ id: string }> };
const id = z.uuid();

/** GET /api/conversations/:id — conversation with all messages (owner only). */
export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  return NextResponse.json(await getConversation(user.id, id.parse((await ctx.params).id)));
});

/** PATCH /api/conversations/:id { title?, pinned? } */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const patch = await parseJson(req, z.object({ title: z.string().trim().min(1).max(120).optional(), pinned: z.boolean().optional() }));
  await updateConversation(user.id, id.parse((await ctx.params).id), patch);
  return NextResponse.json({ ok: true });
});

/** DELETE /api/conversations/:id */
export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const conversationId = id.parse((await ctx.params).id);
  abortConversation(user.id, conversationId); // settle any in-flight generation before the rows disappear
  await deleteConversation(user.id, conversationId);
  return NextResponse.json({ ok: true });
});
