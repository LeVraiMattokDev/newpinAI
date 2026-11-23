import { NextResponse } from "next/server";
import { z } from "zod";
import { createFirstAdmin } from "@/server/auth/bootstrap";
import { emailSchema, nameSchema, passwordSchema } from "@/server/auth/service";
import { clientIp, handler, parseJson } from "@/server/lib/http";
import { rateLimit } from "@/server/lib/rate-limit";

/** POST /api/auth/setup — create the first administrator with the server-side setup token. */
export const POST = handler(async (req: Request) => {
  rateLimit(`setup:${clientIp(req)}`, 10, 15 * 60_000);
  const input = await parseJson(req, z.object({ token: z.string().min(8).max(200), name: nameSchema, email: emailSchema, password: passwordSchema }));
  await createFirstAdmin(input, req.headers.get("user-agent"));
  return NextResponse.json({ ok: true });
});
