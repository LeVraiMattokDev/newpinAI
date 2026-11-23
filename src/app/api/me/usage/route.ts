import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/guards";
import { getUsageSummary } from "@/server/billing/usage";
import { handler } from "@/server/lib/http";

/** GET /api/me/usage — wallet, subscription, per-model and daily usage, recent ledger (caller only). */
export const GET = handler(async () => {
  const user = await requireUser();
  return NextResponse.json(await getUsageSummary(user.id));
});
