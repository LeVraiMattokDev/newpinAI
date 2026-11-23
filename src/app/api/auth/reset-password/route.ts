import { NextResponse } from "next/server";
import { z } from "zod";
import { passwordSchema, resetPassword } from "@/server/auth/service";
import { clientIp, handler, parseJson } from "@/server/lib/http";
import { rateLimit } from "@/server/lib/rate-limit";

export const POST = handler(async (req: Request) => {
  rateLimit(`reset:${clientIp(req)}`, 10, 60 * 60_000);
  const { token, password } = await parseJson(req, z.object({ token: z.string().min(10).max(200), password: passwordSchema }));
  await resetPassword(token, password);
  return NextResponse.json({ ok: true });
});
