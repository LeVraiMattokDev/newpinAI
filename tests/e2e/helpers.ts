import { type APIRequestContext, expect } from "@playwright/test";
import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env", quiet: true });

/** Direct DB access for test setup only (e.g. granting a plan, exhausting a quota). */
export const sql = postgres(process.env.DATABASE_URL!, { max: 2, onnotice: () => {} });

export const uid = () => Math.random().toString(36).slice(2, 10);

export async function signUp(request: APIRequestContext, opts: { plan?: boolean } = {}) {
  const email = `e2e-${uid()}@pinai.local`;
  const password = `pw-${uid()}-${uid()}`;
  const res = await request.post("/api/auth/sign-up", { data: { name: "E2E User", email, password } });
  expect(res.status(), await res.text()).toBe(200);
  if (opts.plan) {
    await sql`insert into subscriptions (user_id, source) select id, 'manual' from users where email = ${email}`;
  }
  return { email, password };
}

export type Ev = { type: string; [k: string]: unknown };

export async function chat(request: APIRequestContext, body: unknown) {
  const res = await request.post("/api/chat", { data: body });
  const text = await res.text();
  if (!res.ok()) return { status: res.status(), error: JSON.parse(text).error as { code: string; message: string }, events: [] as Ev[] };
  const events = text
    .split("\n\n")
    .filter((f) => f.startsWith("data: "))
    .map((f) => JSON.parse(f.slice(6)) as Ev);
  return { status: res.status(), events, error: null };
}

export async function cleanupE2EUsers() {
  await sql`delete from users where email like 'e2e-%@pinai.local'`;
}
