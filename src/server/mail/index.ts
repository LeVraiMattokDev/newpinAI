import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env, isProduction } from "@/server/env";
import { log } from "@/server/lib/logger";

export type Mail = { to: string; subject: string; text: string };

/**
 * Transactional email. Uses Resend when RESEND_API_KEY is set; otherwise, outside
 * production, writes the message to .data/outbox/ so flows can be tested locally.
 */
export async function sendMail(mail: Mail): Promise<void> {
  if (env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) log.error("mail_send_failed", { status: res.status });
    return;
  }
  if (isProduction) {
    log.error("mail_transport_missing", { subject: mail.subject });
    return;
  }
  const dir = path.join(process.cwd(), ".data", "outbox");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}.txt`);
  await writeFile(file, `To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`, { mode: 0o600 });
  log.info("mail_written_to_dev_outbox", { file: path.relative(process.cwd(), file) });
}
