/**
 * Print the one-time setup token used by /setup to create the first administrator.
 * Creates it if missing. Only works while no administrator exists.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import postgres from "postgres";

const sqlc = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
const [{ n }] = await sqlc`select count(*)::int as n from users where role = 'admin'`;
await sqlc.end();
if (n > 0) {
  console.log("An administrator already exists. Use `pnpm admin:promote <email>` to add another.");
  process.exit(0);
}
const file = path.join(process.cwd(), ".data", "setup-token");
mkdirSync(path.dirname(file), { recursive: true });
let token = existsSync(file) ? readFileSync(file, "utf8").trim() : "";
if (!token) {
  token = randomBytes(24).toString("base64url");
  writeFileSync(file, `${token}\n`, { mode: 0o600 });
}
console.log(`Setup token: ${token}\nOpen /setup in the app and paste it to create the first administrator.`);
