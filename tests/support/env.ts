import { config } from "dotenv";

/** Tests use a separate database: DATABASE_URL_TEST, or DATABASE_URL with the db name suffixed "_test". */
export function testEnv() {
  config({ path: ".env", quiet: true });
  const base = process.env.DATABASE_URL_TEST ?? process.env.DATABASE_URL;
  if (!base) throw new Error("Set DATABASE_URL (or DATABASE_URL_TEST) to run tests.");
  const url = new URL(base);
  if (!process.env.DATABASE_URL_TEST && !url.pathname.endsWith("_test")) url.pathname = `${url.pathname}_test`;
  return {
    DATABASE_URL: url.toString(),
    APP_ENCRYPTION_KEY: process.env.APP_ENCRYPTION_KEY || Buffer.alloc(32, 7).toString("base64"),
  };
}
