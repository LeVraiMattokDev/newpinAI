import { expect, request as pwRequest, test } from "@playwright/test";
import { chat, cleanupE2EUsers, signUp, sql } from "./helpers";

test.afterAll(async () => {
  await cleanupE2EUsers();
});

test.describe("accounts", () => {
  test("sign up, sign out, sign in, wrong password", async ({ request }) => {
    const { email, password } = await signUp(request);
    expect((await request.get("/api/me/profile")).status()).toBe(200);
    expect((await request.post("/api/auth/sign-out")).status()).toBe(200);
    expect((await request.get("/api/me/profile")).status()).toBe(401);
    const bad = await request.post("/api/auth/sign-in", { data: { email, password: "nope-nope-nope" } });
    expect(bad.status()).toBe(401);
    const ok = await request.post("/api/auth/sign-in", { data: { email, password } });
    expect(ok.status()).toBe(200);
  });

  test("duplicate sign-up is refused and weak passwords rejected", async ({ request }) => {
    const { email } = await signUp(request);
    const dup = await request.post("/api/auth/sign-up", { data: { name: "x", email, password: "longenough-123" } });
    expect(dup.status()).toBe(409);
    const weak = await request.post("/api/auth/sign-up", { data: { name: "x", email: "e2e-weak@pinai.local", password: "short" } });
    expect(weak.status()).toBe(422);
  });

  test("cross-origin POST is rejected", async ({ request, baseURL }) => {
    const res = await request.post("/api/auth/sign-in", { data: { email: "a@b.c", password: "x" }, headers: { Origin: "https://evil.example" } });
    expect(res.status()).toBe(403);
    void baseURL;
  });

  test("password reset flow", async ({ request }) => {
    const { email } = await signUp(request);
    const token = `e2e-reset-${Math.random().toString(36).slice(2)}`;
    const { createHash } = await import("node:crypto");
    await sql`insert into password_reset_tokens (id, user_id, expires_at) select ${createHash("sha256").update(token).digest("hex")}, id, now() + interval '1 hour' from users where email = ${email}`;
    const res = await request.post("/api/auth/reset-password", { data: { token, password: "brand-new-password-1" } });
    expect(res.status()).toBe(200);
    const again = await request.post("/api/auth/reset-password", { data: { token, password: "brand-new-password-2" } });
    expect(again.status()).toBe(422); // single use
    expect((await request.post("/api/auth/sign-in", { data: { email, password: "brand-new-password-1" } })).status()).toBe(200);
  });
});

test.describe("chat (demo mode)", () => {
  test("a user without a plan cannot send", async ({ request }) => {
    await signUp(request);
    const r = await chat(request, { modelSlug: "glm-5.3-flash", action: { type: "send", content: "hi" } });
    expect(r.status).toBe(403);
    expect(r.error?.code).toBe("no_subscription");
  });

  test("send, regenerate, edit, rename, delete", async ({ request }) => {
    await signUp(request, { plan: true });
    const first = await chat(request, { modelSlug: "glm-5.3-flash", reasoning: true, action: { type: "send", content: "Show me a table" } });
    expect(first.status).toBe(200);
    const meta = first.events[0]!;
    expect(meta.type).toBe("meta");
    expect(meta.isDemo).toBe(true);
    expect(first.events.some((e) => e.type === "reasoning")).toBe(true);
    const done = first.events.at(-1)!;
    expect(done).toMatchObject({ type: "done", status: "complete" });
    expect(Number(done.cost)).toBeGreaterThan(0);
    const conversationId = meta.conversationId as string;

    // switch model + regenerate
    const regen = await chat(request, { modelSlug: "deepseek-v4.1-flash", action: { type: "regenerate", conversationId, messageId: meta.assistantMessageId } });
    expect(regen.events.at(-1)).toMatchObject({ type: "done", status: "complete" });
    let conv = await (await request.get(`/api/conversations/${conversationId}`)).json();
    expect(conv.messages).toHaveLength(2);
    expect(conv.messages[1].modelSlug).toBe("deepseek-v4.1-flash");

    // edit the first message → later turns replaced
    const edit = await chat(request, { modelSlug: "glm-5.3-flash", action: { type: "edit", conversationId, messageId: meta.userMessageId, content: "Write some code" } });
    expect(edit.events.at(-1)).toMatchObject({ status: "complete" });
    conv = await (await request.get(`/api/conversations/${conversationId}`)).json();
    expect(conv.messages).toHaveLength(2);
    expect(conv.messages[0].content).toBe("Write some code");
    expect(conv.messages[1].content).toContain("```ts");

    expect((await request.patch(`/api/conversations/${conversationId}`, { data: { title: "Renamed" } })).status()).toBe(200);
    const list = await (await request.get("/api/conversations?q=Renamed")).json();
    expect(list.items[0].title).toBe("Renamed");
    const search = await (await request.get("/api/conversations?q=some%20code")).json();
    expect(search.items.map((i: { id: string }) => i.id)).toContain(conversationId);
    expect((await request.delete(`/api/conversations/${conversationId}`)).status()).toBe(200);
    expect((await request.get(`/api/conversations/${conversationId}`)).status()).toBe(404);
  });

  test("stop a generation; partial reply is kept and charged as estimated-or-demo", async ({ request, baseURL }) => {
    await signUp(request, { plan: true });
    const controller = new AbortController();
    const res = await fetch(`${baseURL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseURL!, Cookie: (await request.storageState()).cookies.map((c) => `${c.name}=${c.value}`).join("; ") },
      body: JSON.stringify({ modelSlug: "glm-5.3-flash", action: { type: "send", content: "/demo long" } }),
      signal: controller.signal,
    });
    const reader = res.body!.getReader();
    const first = new TextDecoder().decode((await reader.read()).value);
    const meta = JSON.parse(first.split("\n\n")[0]!.slice(6));
    await new Promise((r) => setTimeout(r, 1200));
    const stop = await request.post("/api/chat/stop", { data: { assistantMessageId: meta.assistantMessageId } });
    expect((await stop.json()).stopped).toBe(true);
    let rest = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      rest += new TextDecoder().decode(value);
    }
    expect(rest).toContain('"status":"stopped"');
    const conv = await (await request.get(`/api/conversations/${meta.conversationId}`)).json();
    const reply = conv.messages.at(-1);
    expect(reply.status).toBe("stopped");
    expect(reply.content.length).toBeGreaterThan(0);
    expect(reply.content.length).toBeLessThan(4000);
  });

  test("simulated provider failures surface clean errors and charge nothing", async ({ request }) => {
    await signUp(request, { plan: true });
    for (const kind of ["rate_limit", "auth", "unavailable", "budget"]) {
      const r = await chat(request, { modelSlug: "glm-5.3-flash", action: { type: "send", content: `/demo error ${kind}` } });
      const done = r.events.at(-1)!;
      expect(done).toMatchObject({ type: "done", status: "error", cost: 0 });
      expect(String(done.errorMessage)).not.toMatch(/Demo:|stack|Error:/);
    }
    const usage = await (await request.get("/api/me/usage")).json();
    expect(usage.wallet.used).toBe(0);
    expect(usage.wallet.reserved).toBe(0);
  });

  test("exhausted weekly quota blocks sending, renewal restores it", async ({ request }) => {
    const { email } = await signUp(request, { plan: true });
    await chat(request, { modelSlug: "glm-5.3-flash", action: { type: "send", content: "hello" } });
    await sql`update credit_wallets set used = allowance where user_id = (select id from users where email = ${email})`;
    const blocked = await chat(request, { modelSlug: "glm-5.3-flash", action: { type: "send", content: "again" } });
    expect(blocked.status).toBe(402);
    expect(blocked.error?.code).toBe("quota_exhausted");
    // simulate the week passing
    await sql`update credit_wallets set period_start = now() - interval '8 days', period_end = now() - interval '1 day' where user_id = (select id from users where email = ${email})`;
    const after = await chat(request, { modelSlug: "glm-5.3-flash", action: { type: "send", content: "new week" } });
    expect(after.status).toBe(200);
    const usage = await (await request.get("/api/me/usage")).json();
    expect(usage.wallet.used).toBeLessThan(usage.wallet.allowance / 100);
  });

  test("concurrent sends never push usage past the allowance", async ({ request }) => {
    const { email } = await signUp(request, { plan: true });
    // Leave room for only a couple of requests.
    await sql`insert into credit_wallets (user_id, period_start, period_end, allowance, used) select id, now(), now() + interval '7 days', 20000000, 19985000 from users where email = ${email} on conflict (user_id) do update set used = 19985000`;
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => chat(request, { modelSlug: "deepseek-v4.1-flash", action: { type: "send", content: `parallel ${i}` } })),
    );
    expect(results.some((r) => r.error?.code === "quota_exhausted" || r.status === 429)).toBe(true);
    const usage = await (await request.get("/api/me/usage")).json();
    expect(usage.wallet.used + usage.wallet.reserved).toBeLessThanOrEqual(usage.wallet.allowance + 2000);
  });
});

test.describe("authorization", () => {
  test("users cannot read or modify another user's conversations", async ({ baseURL }) => {
    const a = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
    const b = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
    await signUp(a, { plan: true });
    await signUp(b, { plan: true });
    const r = await chat(a, { modelSlug: "glm-5.3-flash", action: { type: "send", content: "private" } });
    const id = r.events[0]!.conversationId as string;
    expect((await b.get(`/api/conversations/${id}`)).status()).toBe(404);
    expect((await b.patch(`/api/conversations/${id}`, { data: { title: "pwned" } })).status()).toBe(404);
    expect((await b.delete(`/api/conversations/${id}`)).status()).toBe(404);
    const hijack = await chat(b, { modelSlug: "glm-5.3-flash", action: { type: "send", conversationId: id, content: "hi" } });
    expect(hijack.status).toBe(404);
    const list = await (await b.get("/api/conversations")).json();
    expect(list.items.map((i: { id: string }) => i.id)).not.toContain(id);
    await a.dispose();
    await b.dispose();
  });

  test("non-admins are kept out of the admin area", async ({ request }) => {
    await signUp(request, { plan: true });
    const page = await request.get("/admin", { maxRedirects: 0 });
    expect([302, 303, 307, 308]).toContain(page.status());
    expect(page.headers()["location"]).not.toContain("/admin");
  });

  test("anonymous requests to private APIs get 401", async ({ baseURL }) => {
    const anon = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
    for (const path of ["/api/conversations", "/api/me/usage", "/api/models", "/api/me/profile"]) {
      expect((await anon.get(path)).status(), path).toBe(401);
    }
    expect((await anon.post("/api/chat", { data: {} })).status()).toBe(401);
    await anon.dispose();
  });
});
