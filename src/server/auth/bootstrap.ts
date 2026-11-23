import "server-only";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { audit } from "@/server/lib/audit";
import { randomToken, safeEqual } from "@/server/lib/crypto";
import { AppError } from "@/server/lib/errors";
import { log } from "@/server/lib/logger";
import { hashPassword } from "./password";
import { createSession } from "./session";

/**
 * First-administrator bootstrap. While no administrator exists, /setup accepts a
 * one-time token that is only readable on the server (.data/setup-token, mode 600).
 * Nothing is predefined in the repository; the file is created on first use.
 */
const TOKEN_FILE = path.join(process.cwd(), ".data", "setup-token");

export async function adminExists() {
  const [row] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.role, "admin")).limit(1);
  return Boolean(row);
}

export async function ensureSetupToken(): Promise<void> {
  if (await adminExists()) return;
  if (existsSync(TOKEN_FILE)) return;
  await mkdir(path.dirname(TOKEN_FILE), { recursive: true });
  await writeFile(TOKEN_FILE, `${randomToken(24)}\n`, { mode: 0o600 });
  log.info("setup_token_created", { file: ".data/setup-token" });
}

export async function createFirstAdmin(input: { token: string; name: string; email: string; password: string }, userAgent: string | null) {
  if (await adminExists()) throw new AppError("not_found", "Setup is already complete.");
  let expected = "";
  try {
    expected = (await readFile(TOKEN_FILE, "utf8")).trim();
  } catch {
    throw new AppError("forbidden", "No setup token exists on the server yet. Reload this page to create one.");
  }
  if (!expected || !safeEqual(expected, input.token.trim())) throw new AppError("forbidden", "The setup token is incorrect.");

  const passwordHash = await hashPassword(input.password);
  const user = await db.transaction(async (tx) => {
    // Serialize concurrent setup attempts.
    await tx.execute(sql`select pg_advisory_xact_lock(424242)`);
    const [already] = await tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.role, "admin")).limit(1);
    if (already) throw new AppError("not_found", "Setup is already complete.");
    const [existing] = await tx.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${input.email.toLowerCase()}`).limit(1);
    if (existing) {
      // Someone may have pre-registered this email: drop their sessions and reset links.
      await tx.delete(schema.sessions).where(eq(schema.sessions.userId, existing.id));
      await tx.delete(schema.passwordResetTokens).where(eq(schema.passwordResetTokens.userId, existing.id));
      const [u] = await tx.update(schema.users).set({ role: "admin", passwordHash, name: input.name, status: "active" }).where(eq(schema.users.id, existing.id)).returning();
      return u!;
    }
    const [u] = await tx.insert(schema.users).values({ name: input.name, email: input.email, passwordHash, role: "admin" }).returning();
    return u!;
  });
  await writeFile(TOKEN_FILE, "", { mode: 0o600 }); // burn the token
  await audit({ actorId: user.id, action: "admin.bootstrap", targetType: "user", targetId: user.id });
  await createSession(user.id, userAgent);
  return user;
}
