import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { SetupForm } from "@/components/auth/setup-form";
import { adminExists, ensureSetupToken } from "@/server/auth/bootstrap";

export const metadata: Metadata = { title: "First-time setup", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (await adminExists()) notFound();
  await ensureSetupToken();
  return (
    <AuthShell title="Create the first administrator" lead="This instance has no administrator yet. The setup token proves you have access to the server; it works once.">
      <SetupForm />
    </AuthShell>
  );
}
