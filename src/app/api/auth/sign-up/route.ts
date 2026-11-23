import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema, nameSchema, passwordSchema, signUp } from "@/server/auth/service";
import { clientIp, handler, parseJson } from "@/server/lib/http";
import { rateLimit } from "@/server/lib/rate-limit";

export const POST = handler(async (req: Request) => {
  rateLimit(`signup:${clientIp(req)}`, 20, 60 * 60_000);
  const input = await parseJson(req, z.object({ name: nameSchema, email: emailSchema, password: passwordSchema }));
  await signUp(input, req.headers.get("user-agent"));
  return NextResponse.json({ ok: true });
});
