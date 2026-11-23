/**
 * Idempotent catalog seed: inserts the launch models if they are missing.
 * Safe in every environment (it never overwrites admin edits).
 *
 *   pnpm db:seed          → models only
 *   pnpm db:seed --dev    → also creates local demo users (refused in production)
 */
import { randomBytes } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "../src/server/db/schema.ts";

const client = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema, casing: "snake_case" });

// Prices: µ$ per 1M tokens, from Mistral's public pricing page (checked 2026-11-24).
const launchModels: (typeof schema.models.$inferInsert)[] = [
  {
    slug: "deepseek-v4.1-flash",
    displayName: "DeepSeek V4.1 Flash",
    vendor: "DeepSeek",
    description: "Fast general model with optional reasoning and a 1M-token context.",
    providerKind: "mistral",
    providerModelId: "deepseek-v4-1-flash-1017",
    contextWindow: 1_048_576,
    maxOutputTokens: 8192,
    inputPrice: 300_000,
    cachedInputPrice: 7_000,
    outputPrice: 1_200_000,
    reasoning: { off: "none", on: "high" },
    supportsVision: true,
    sortOrder: 10,
  },
  {
    slug: "glm-5.3-flash",
    displayName: "GLM 5.3 Flash",
    vendor: "Z.ai",
    description: "Fast, low-cost model for everyday and coding tasks, with a 1M-token context.",
    providerKind: "mistral",
    providerModelId: "zai-glm-5-3-flash",
    contextWindow: 1_048_576,
    maxOutputTokens: 8192,
    inputPrice: 150_000,
    cachedInputPrice: 30_000,
    outputPrice: 500_000,
    // Mistral documents low/high/max for GLM 5.3; "low" is the lightest setting.
    reasoning: { off: "low", on: "high" },
    supportsVision: true,
    sortOrder: 20,
  },
];

async function main() {
  for (const m of launchModels) {
    await db.insert(schema.models).values(m).onConflictDoNothing({ target: schema.models.slug });
  }
  console.log(`Models: ${launchModels.map((m) => m.slug).join(", ")} (inserted if missing).`);

  if (process.argv.includes("--dev")) {
    if (process.env.NODE_ENV === "production") throw new Error("--dev seeding is refused in production.");
    const password = randomBytes(9).toString("base64url");
    const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const [u] = await db
      .insert(schema.users)
      .values({ name: "Demo Subscriber", email: "subscriber@pinai.local", passwordHash })
      .onConflictDoNothing()
      .returning();
    if (u) {
      await db.insert(schema.subscriptions).values({ userId: u.id, source: "manual" });
      console.log(`Dev user subscriber@pinai.local / ${password} (active plan).`);
    } else console.log("Dev user already exists.");
  }
  const [{ n }] = (await db.execute(sql`select count(*)::int as n from models`)) as unknown as [{ n: number }];
  console.log(`Catalog now has ${n} model(s).`);
  await client.end();
}

main().catch(async (e) => {
  console.error(e);
  await client.end();
  process.exit(1);
});
