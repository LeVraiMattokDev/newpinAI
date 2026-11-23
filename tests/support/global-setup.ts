import { execSync } from "node:child_process";
import { testEnv } from "./env";

export default function setup() {
  const env = testEnv();
  execSync("pnpm exec drizzle-kit migrate", { stdio: "inherit", env: { ...process.env, ...env } });
}
