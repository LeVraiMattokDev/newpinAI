import { NextResponse } from "next/server";
import { destroyCurrentSession } from "@/server/auth/session";
import { handler } from "@/server/lib/http";

export const POST = handler(async () => {
  await destroyCurrentSession();
  return NextResponse.json({ ok: true });
});
