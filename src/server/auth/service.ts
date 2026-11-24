import "server-only";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { env } from "@/server/env";
import { audit } from "@/server/lib/audit";
import { randomToken, sha256 } from "@/server/lib/crypto";
import { AppError } from "@/server/lib/errors";
import { getSetting } from "@/server/lib/settings";
import { sendMail } from "@/server/mail";
import { burnPasswordCheck, hashPassword, verifyPassword } from "./password";
import { createSession, destroyAllSessions } from "./session";

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);
export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(200, "That password is too long.")
  .refine((p) => !/^(.)\1+$/.test(p), "Choose a less predictable password.");
export const nameSchema = z.string().trim().min(1, "Enter your name.").max(80);

async function findUserByEmail(email: string) {
  const [u] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email.toLowerCase()}`).limit(1);
  return u ?? null;
}

export async function signUp(input: { name: string; email: string; password: string }, userAgent: string | null) {
  if (!(await getSetting("signups_enabled"))) throw new AppError("forbidden", "Sign-ups are closed for now.");
  if (await findUserByEmail(input.email)) {
    throw new AppError("conflict", "An account with this email already exists. Try signing in.");
  }
  const passwordHash = await hashPassword(input.password);
  let user: schema.User;
  try {
    [user] = (await db.insert(schema.users).values({ name: input.name, email: input.email, passwordHash }).returning()) as [schema.User];
  } catch {
    throw new AppError("conflict", "An account with this email already exists. Try signing in.");
  }
  await audit({ actorId: user.id, action: "user.sign_up", targetType: "user", targetId: user.id });
  await createSession(user.id, userAgent);
  return user;
}

export async function signIn(input: { email: string; password: string }, userAgent: string | null) {
  const user = await findUserByEmail(input.email);
  if (!user) {
    await burnPasswordCheck(input.password);
    throw new AppError("unauthenticated", "Email or password is incorrect.");
  }
  if (!(await verifyPassword(user.passwordHash, input.password))) {
    throw new AppError("unauthenticated", "Email or password is incorrect.");
  }
  if (user.status !== "active") throw new AppError("forbidden", "This account is suspended. Contact support if you think this is a mistake.");
  await createSession(user.id, userAgent);
  await db.update(schema.users).set({ lastActiveAt: new Date() }).where(eq(schema.users.id, user.id));
  return user;
}

export async function changePassword(userId: string, current: string, next: string) {
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!user || !(await verifyPassword(user.passwordHash, current))) {
    throw new AppError("invalid_input", "Your current password is incorrect.", 422, { field: "currentPassword" });
  }
  await db.update(schema.users).set({ passwordHash: await hashPassword(next) }).where(eq(schema.users.id, userId));
  await db.update(schema.passwordResetTokens).set({ usedAt: new Date() }).where(and(eq(schema.passwordResetTokens.userId, userId), isNull(schema.passwordResetTokens.usedAt)));
  await destroyAllSessions(userId, true);
  await audit({ actorId: userId, action: "user.password_changed", targetType: "user", targetId: userId });
}

const RESET_TTL_MS = 60 * 60 * 1000;

/** Always succeeds from the caller's point of view (no account enumeration). */
export async function requestPasswordReset(email: string) {
  const user = await findUserByEmail(email);
  if (!user || user.status !== "active") return;
  const token = randomToken(32);
  await db.insert(schema.passwordResetTokens).values({ id: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + RESET_TTL_MS) });
  const link = `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  // Not awaited: response time must not reveal whether the account exists.
  void sendMail({
    to: user.email,
    subject: "Reset your PinAI password",
    text: `Hi ${user.name},\n\nSomeone (hopefully you) asked to reset the password of your PinAI account.\nOpen this link within one hour to choose a new password:\n\n${link}\n\nIf you did not ask for this, you can ignore this email.\n\nPinAI`,
  }).catch(() => {});
  await audit({ actorId: user.id, action: "user.password_reset_requested", targetType: "user", targetId: user.id });
}

export async function resetPassword(token: string, password: string) {
  const id = sha256(token);
  const result = await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(schema.passwordResetTokens)
      .where(and(eq(schema.passwordResetTokens.id, id), isNull(schema.passwordResetTokens.usedAt), gt(schema.passwordResetTokens.expiresAt, new Date())))
      .for("update");
    if (!row) return null;
    // Burn every outstanding reset link for this user, not just this one.
    await tx.update(schema.passwordResetTokens).set({ usedAt: new Date() }).where(and(eq(schema.passwordResetTokens.userId, row.userId), isNull(schema.passwordResetTokens.usedAt)));
    await tx.update(schema.users).set({ passwordHash: await hashPassword(password) }).where(eq(schema.users.id, row.userId));
    return row.userId;
  });
  if (!result) throw new AppError("invalid_input", "This reset link is invalid or has expired. Request a new one.");
  await destroyAllSessions(result);
  await audit({ actorId: result, action: "user.password_reset", targetType: "user", targetId: result });
}
