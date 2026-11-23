import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, authLink } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/reset-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const sp = await searchParams;
  const token = (Array.isArray(sp.token) ? sp.token[0] : sp.token) ?? "";
  return (
    <AuthShell
      title="Choose a new password"
      lead={token ? "Signing in elsewhere will stop working once you save." : undefined}
      footer={
        <p>
          <Link href="/sign-in" className={authLink}>
            Back to sign in
          </Link>
        </p>
      }
    >
      {token ? (
        <ResetForm token={token} />
      ) : (
        <div className="space-y-3 border-l-2 border-danger pl-3">
          <p className="text-sm text-danger">This reset link is incomplete.</p>
          <p className="text-sm text-fg-2">
            Open the link from your email again, or{" "}
            <Link href="/forgot-password" className={authLink}>
              request a new one
            </Link>
            .
          </p>
        </div>
      )}
    </AuthShell>
  );
}
