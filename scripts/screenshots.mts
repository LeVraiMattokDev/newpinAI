/**
 * Capture full-page screenshots for visual review.
 *   pnpm exec tsx scripts/screenshots.mts --out screenshots/audit --paths /,/pricing --widths 375,1440 [--login sub@pinai.local:password]
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const arg = (name: string, def?: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1]! : def;
};
const base = arg("base", "http://127.0.0.1:3000")!;
const out = arg("out", "screenshots/audit")!;
const paths = arg("paths", "/")!.split(",");
const widths = arg("widths", "375,768,1440")!.split(",").map(Number);
const themes = arg("themes", "light,dark")!.split(",") as ("light" | "dark")[];
const login = arg("login");
const fullPage = arg("full", "true") === "true";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errors: string[] = [];
for (const theme of themes) {
  const ctx = await browser.newContext({ colorScheme: theme, deviceScaleFactor: 1 });
  if (login) {
    const [email, password] = login.split(":");
    const r = await ctx.request.post(`${base}/api/auth/sign-in`, { data: { email, password }, headers: { Origin: base } });
    if (!r.ok()) throw new Error(`login failed ${r.status()}`);
  }
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(`[${theme}] ${page.url()} ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`[${theme}] ${page.url()} ${e.message}`));
  for (const p of paths) {
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: w < 500 ? 812 : 900 });
      await page.goto(base + p, { waitUntil: "networkidle" });
      await page.waitForTimeout(Number(arg("wait", "1200")));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 0) errors.push(`[${theme}] ${p} @${w}: horizontal overflow ${overflow}px`);
      const name = `${p === "/" ? "home" : p.replace(/^\//, "").replace(/[/?=&]/g, "_")}-${w}-${theme}.png`;
      await page.screenshot({ path: path.join(out, name), fullPage });
    }
  }
  await ctx.close();
}
await browser.close();
console.log(errors.length ? `Issues:\n${errors.join("\n")}` : "No console errors or overflow.");
