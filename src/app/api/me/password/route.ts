import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/auth/guards";
import { changePassword, passwordSchema } from "@/server/auth/service";
import { handler, parseJson } from "@/server/lib/http";
import { rateLimit } from "@/server/lib/rate-limit";

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  rateLimit(`password:${user.id}`, 5, 15 * 60_000);
  const input = await parseJson(req, z.object({ currentPassword: z.string().min(1).max(200), newPassword: passwordSchema }));
  await changePassword(user.id, input.currentPassword, input.newPassword);
  return NextResponse.json({ ok: true });
});
