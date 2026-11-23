import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const publicPages = ["/", "/pricing", "/sign-in", "/sign-up", "/forgot-password", "/terms", "/privacy"];

for (const path of publicPages) {
  for (const scheme of ["light", "dark"] as const) {
    test(`a11y ${path} (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path);
      await page.waitForTimeout(800);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
    });
  }
}

for (const path of ["/chat", "/account", "/account/usage"]) {
  test(`a11y signed-in ${path}`, async ({ page }) => {
    await page.request.post("/api/auth/sign-in", { data: { email: "sub@pinai.local", password: "devpassword-123" } });
    await page.goto(path);
    await page.waitForTimeout(800);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
  });
}

for (const path of ["/admin", "/admin/users", "/admin/provider", "/admin/models", "/admin/settings", "/admin/audit"]) {
  test(`a11y admin ${path}`, async ({ page }) => {
    await page.request.post("/api/auth/sign-in", { data: { email: "admin@pinai.local", password: "devpassword-123" } });
    await page.goto(path);
    await page.waitForTimeout(800);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
  });
}
