import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema, nameSchema, passwordSchema, signUp } from "@/server/auth/service";
import { handler, ipRateLimit, parseJson } from "@/server/lib/http";

export const POST = handler(async (req: Request) => {
  ipRateLimit(req, "signup", 20, 60 * 60_000);
  const input = await parseJson(req, z.object({ name: nameSchema, email: emailSchema, password: passwordSchema }));
  await signUp(input, req.headers.get("user-agent"));
  return NextResponse.json({ ok: true });
});
