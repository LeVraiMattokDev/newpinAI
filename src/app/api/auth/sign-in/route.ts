import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema, signIn } from "@/server/auth/service";
import { clientIp, handler, parseJson } from "@/server/lib/http";
import { rateLimit } from "@/server/lib/rate-limit";

export const POST = handler(async (req: Request) => {
  const input = await parseJson(req, z.object({ email: emailSchema, password: z.string().min(1).max(200) }));
  rateLimit(`signin:${clientIp(req)}`, 20, 15 * 60_000);
  rateLimit(`signin:${input.email}`, 8, 15 * 60_000);
  const user = await signIn(input, req.headers.get("user-agent"));
  return NextResponse.json({ ok: true, role: user.role });
});
