import "server-only";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { db, schema } from "@/server/db";
import { cookieSecure } from "@/server/env";
import { randomToken, sha256 } from "@/server/lib/crypto";

export const SESSION_COOKIE = "pinai_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_SESSION_AGE_MS = 90 * 24 * 60 * 60 * 1000; // absolute lifetime, regardless of activity
const RENEW_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000; // sliding renewal when < 15 days left

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  status: "active" | "suspended";
  preferences: schema.UserPreferences;
};

export async function createSession(userId: string, userAgent: string | null) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(schema.sessions).values({ id: sha256(token), userId, expiresAt, userAgent: userAgent?.slice(0, 300) ?? null });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  // Opportunistic cleanup of expired sessions.
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
}

/** Resolve the current session. Cached per request. Returns null when absent, expired or suspended. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;
  const id = sha256(token);
  const rows = await db
    .select({
      sessionExpiresAt: schema.sessions.expiresAt,
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      role: schema.users.role,
      status: schema.users.status,
      preferences: schema.users.preferences,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, id), gt(schema.sessions.expiresAt, new Date()), gt(schema.sessions.createdAt, new Date(Date.now() - MAX_SESSION_AGE_MS))))
    .limit(1);
  const row = rows[0];
  if (!row || row.status !== "active") return null;
  if (row.sessionExpiresAt.getTime() - Date.now() < RENEW_THRESHOLD_MS) {
    await db
      .update(schema.sessions)
      .set({ expiresAt: new Date(Date.now() + SESSION_TTL_MS) })
      .where(eq(schema.sessions.id, id));
  }
  const { sessionExpiresAt: _ignored, ...user } = row;
  void _ignored;
  return user;
});

export async function destroyCurrentSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: string, exceptCurrent = false) {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const all = await db.select({ id: schema.sessions.id }).from(schema.sessions).where(eq(schema.sessions.userId, userId));
  const keep = exceptCurrent && token ? sha256(token) : null;
  for (const s of all) if (s.id !== keep) await db.delete(schema.sessions).where(eq(schema.sessions.id, s.id));
}
