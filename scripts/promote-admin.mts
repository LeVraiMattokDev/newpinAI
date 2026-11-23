/**
 * Promote an existing account to administrator. Requires shell access to the
 * server (that is the security boundary). Usage: pnpm admin:promote you@example.com
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "../src/server/db/schema.ts";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: pnpm admin:promote <email>");
  process.exit(1);
}
const client = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema, casing: "snake_case" });

const rows = await db
  .update(schema.users)
  .set({ role: "admin" })
  .where(sql`lower(${schema.users.email}) = ${email}`)
  .returning({ id: schema.users.id });
if (!rows.length) {
  console.error(`No account with email ${email}. Sign up first, then run this again.`);
  await client.end();
  process.exit(1);
}
await db.insert(schema.auditLogs).values({ actorId: null, action: "admin.promoted_via_cli", targetType: "user", targetId: rows[0]!.id });
console.log(`${email} is now an administrator.`);
await client.end();
