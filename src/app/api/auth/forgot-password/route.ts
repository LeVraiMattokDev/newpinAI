import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema, requestPasswordReset } from "@/server/auth/service";
import { clientIp, handler, parseJson } from "@/server/lib/http";
import { rateLimit } from "@/server/lib/rate-limit";

/** Always responds the same way, whether or not the email exists. */
export const POST = handler(async (req: Request) => {
  rateLimit(`forgot:${clientIp(req)}`, 5, 60 * 60_000);
  const { email } = await parseJson(req, z.object({ email: emailSchema }));
  await requestPasswordReset(email);
  return NextResponse.json({ ok: true });
});
