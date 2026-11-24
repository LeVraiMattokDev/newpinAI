import { expect, test } from "@playwright/test";
import { cleanupE2EUsers, sql, uid } from "./helpers";

test.afterAll(async () => {
  await cleanupE2EUsers();
});

test("landing and pricing render with the key facts", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("$20").first()).toBeVisible();
  await page.goto("/pricing");
  await expect(page.getByText(/not available yet/i).first()).toBeVisible();
  await expect(page.getByText(/unlimited/i).first()).toBeVisible(); // only in "Not unlimited" / FAQ context
});

test("sign up in the browser, get blocked without a plan, then chat once a plan is assigned", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const email = `e2e-${uid()}@pinai.local`;
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Browser Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(`pw-${uid()}-${uid()}`);
  await page.getByRole("button", { name: /create account/i }).click();
  await page.waitForURL(/\/chat/);

  // No plan yet → composer explains why it can't send.
  await expect(page.getByRole("link", { name: /pricing|plan/i }).first()).toBeVisible();

  await sql`insert into subscriptions (user_id, source) select id, 'manual' from users where email = ${email}`;
  await page.reload();
  const box = page.getByRole("textbox", { name: "Message" });
  await box.fill("Show me a table please");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.waitForURL(/\/chat\/[0-9a-f-]{36}/);
  await expect(page.getByRole("table").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/demo/i).first()).toBeVisible();
  // Conversation persists across reloads.
  await page.reload();
  await expect(page.getByRole("table").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("stop button halts a long reply", async ({ page, request }) => {
  const email = `e2e-${uid()}@pinai.local`;
  const password = `pw-${uid()}-${uid()}`;
  await request.post("/api/auth/sign-up", { data: { name: "Stopper", email, password } });
  await sql`insert into subscriptions (user_id, source) select id, 'manual' from users where email = ${email}`;
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/chat/);
  await page.getByRole("textbox", { name: "Message" }).fill("/demo long");
  await page.getByRole("button", { name: "Send message" }).click();
  const stop = page.getByRole("button", { name: "Stop generating" });
  await expect(stop).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(1500);
  await stop.click();
  await expect(page.getByRole("button", { name: "Send message" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/stopped/i).first()).toBeVisible();
});

test("a regular user is redirected away from /admin", async ({ page, request }) => {
  const email = `e2e-${uid()}@pinai.local`;
  const password = `pw-${uid()}-${uid()}`;
  await request.post("/api/auth/sign-up", { data: { name: "Nosy", email, password } });
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
});

test("unauthenticated visitors are sent to sign-in from private pages", async ({ page }) => {
  await page.goto("/account/usage");
  await expect(page).toHaveURL(/\/sign-in\?next=/);
});

test("user and model text cannot inject HTML or javascript: links", async ({ page, request }) => {
  const email = `e2e-${uid()}@pinai.local`;
  const password = `pw-${uid()}-${uid()}`;
  await request.post("/api/auth/sign-up", { data: { name: "XSS", email, password } });
  await sql`insert into subscriptions (user_id, source) select id, 'manual' from users where email = ${email}`;
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/chat/);
  const payload = '<img src=x onerror="window.__xss=1"> [click](javascript:window.__xss=2) <script>window.__xss=3</script>';
  await page.getByRole("textbox", { name: "Message" }).fill(payload);
  await page.getByRole("button", { name: "Send message" }).click();
  await page.waitForURL(/\/chat\/[0-9a-f-]{36}/);
  await expect(page.getByRole("button", { name: "Send message" })).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  expect(await page.locator('a[href^="javascript:"]').count()).toBe(0);
  expect(await page.locator("main img[src='x']").count()).toBe(0);
});
