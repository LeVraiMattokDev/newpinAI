import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/server/db";
import type { Tx } from "@/server/db";

/**
 * Runtime settings editable from the admin dashboard (no redeploy needed).
 * Every key has a schema and a default.
 */
const defs = {
  /** "demo": every model is served by the clearly labelled demo provider. "live": real providers. */
  provider_mode: { schema: z.enum(["demo", "live"]), default: "demo" as const },
  plan: {
    schema: z.object({
      name: z.string(),
      monthlyPriceCents: z.number().int().nonnegative(),
      weeklyAllowance: z.number().int().nonnegative(), // µ$
    }),
    default: { name: "PinAI", monthlyPriceCents: 1000, weeklyAllowance: 20_000_000 },
  },
  signups_enabled: { schema: z.boolean(), default: true },
  /** Allow active subscriptions beyond what the provider budget can cover. Off by default. */
  allow_overcommit: { schema: z.boolean(), default: false },
  /** Ceiling for a single request's credit reservation (µ$). */
  max_request_reservation: { schema: z.number().int().positive(), default: 500_000 },
} satisfies Record<string, { schema: z.ZodType; default: unknown }>;

type Defs = typeof defs;
export type SettingKey = keyof Defs;
export type SettingValue<K extends SettingKey> = z.infer<Defs[K]["schema"]>;

export async function getSetting<K extends SettingKey>(key: K, tx?: Tx): Promise<SettingValue<K>> {
  const rows = await (tx ?? db).select().from(schema.appSettings).where(eq(schema.appSettings.key, key)).limit(1);
  const def = defs[key];
  if (!rows[0]) return def.default as SettingValue<K>;
  const parsed = def.schema.safeParse(rows[0].value);
  return (parsed.success ? parsed.data : def.default) as SettingValue<K>;
}

export async function setSetting<K extends SettingKey>(key: K, value: SettingValue<K>, tx?: Tx) {
  const parsed = defs[key].schema.parse(value);
  await (tx ?? db)
    .insert(schema.appSettings)
    .values({ key, value: parsed as object })
    .onConflictDoUpdate({ target: schema.appSettings.key, set: { value: parsed as object, updatedAt: new Date() } });
}
