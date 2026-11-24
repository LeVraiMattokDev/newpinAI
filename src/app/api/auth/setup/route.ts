import { NextResponse } from "next/server";
import { z } from "zod";
import { createFirstAdmin } from "@/server/auth/bootstrap";
import { emailSchema, nameSchema, passwordSchema } from "@/server/auth/service";
import { handler, ipRateLimit, parseJson } from "@/server/lib/http";

/** POST /api/auth/setup — create the first administrator with the server-side setup token. */
export const POST = handler(async (req: Request) => {
  ipRateLimit(req, "setup", 10, 15 * 60_000);
  const input = await parseJson(req, z.object({ token: z.string().min(8).max(200), name: nameSchema, email: emailSchema, password: passwordSchema }));
  await createFirstAdmin(input, req.headers.get("user-agent"));
  return NextResponse.json({ ok: true });
});
