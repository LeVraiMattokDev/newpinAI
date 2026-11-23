import { testEnv } from "./env";

const env = testEnv();
process.env.DATABASE_URL = env.DATABASE_URL;
process.env.APP_ENCRYPTION_KEY = env.APP_ENCRYPTION_KEY;
Object.assign(process.env, { NODE_ENV: "test" });
process.env.LOG_LEVEL = "error";
