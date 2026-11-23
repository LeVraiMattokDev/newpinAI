import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/auth/guards";
import { stopGeneration } from "@/server/chat/service";
import { handler, parseJson } from "@/server/lib/http";

/** POST /api/chat/stop { assistantMessageId } — abort an in-flight generation owned by the caller. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const { assistantMessageId } = await parseJson(req, z.object({ assistantMessageId: z.uuid() }));
  return NextResponse.json({ stopped: stopGeneration(user.id, assistantMessageId) });
});
