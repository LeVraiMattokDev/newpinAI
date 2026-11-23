import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/guards";
import { getModelCatalog } from "@/server/chat/models";
import { handler } from "@/server/lib/http";

/** GET /api/models — enabled models, provider mode (demo|live) and the caller's access state. */
export const GET = handler(async () => {
  const user = await requireUser();
  return NextResponse.json(await getModelCatalog(user));
});
