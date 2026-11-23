import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell, authLink } from "@/components/auth/auth-shell";
import { safeNext } from "@/components/auth/api";
import { SignInForm } from "@/components/auth/sign-in-form";
import { getSessionUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = safeNext(raw);
  if (await getSessionUser().catch(() => null)) redirect(next);
  const q = raw && next === raw ? `?next=${encodeURIComponent(raw)}` : "";
  return (
    <AuthShell
      title="Sign in"
      lead="Welcome back."
      footer={
        <p>
          No account yet?{" "}
          <Link href={`/sign-up${q}`} className={authLink}>
            Create one
          </Link>
        </p>
      }
    >
      <SignInForm next={next} />
    </AuthShell>
  );
}
