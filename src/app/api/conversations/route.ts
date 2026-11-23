import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/guards";
import { listConversations } from "@/server/chat/queries";
import { handler } from "@/server/lib/http";

/** GET /api/conversations?q=&before=ISO — the caller's conversations. */
export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.slice(0, 200) ?? undefined;
  const beforeRaw = url.searchParams.get("before");
  const before = beforeRaw && !Number.isNaN(Date.parse(beforeRaw)) ? beforeRaw : undefined;
  return NextResponse.json(await listConversations(user.id, { q, before }));
});
