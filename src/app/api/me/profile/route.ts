import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/auth/guards";
import { nameSchema } from "@/server/auth/service";
import { db, schema } from "@/server/db";
import { handler, parseJson } from "@/server/lib/http";

/** PATCH /api/me/profile { name?, preferences? } — the caller's own profile and preferences. */
export const PATCH = handler(async (req: Request) => {
  const user = await requireUser();
  const input = await parseJson(
    req,
    z.object({
      name: nameSchema.optional(),
      preferences: z
        .object({ defaultModel: z.string().max(100).optional(), sendOnEnter: z.boolean().optional(), reasoningDefault: z.boolean().optional() })
        .optional(),
    }),
  );
  await db
    .update(schema.users)
    .set({
      ...(input.name ? { name: input.name } : {}),
      ...(input.preferences ? { preferences: { ...user.preferences, ...input.preferences } } : {}),
    })
    .where(eq(schema.users.id, user.id));
  return NextResponse.json({ ok: true });
});

/** GET /api/me/profile */
export const GET = async () => {
  const user = await requireUser().catch(() => null);
  if (!user) return NextResponse.json({ error: { code: "unauthenticated", message: "Please sign in." } }, { status: 401 });
  return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, preferences: user.preferences } });
};
