import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell, authLink } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { getSessionUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Create account" };

export default async function SignUpPage() {
  if (await getSessionUser().catch(() => null)) redirect("/chat");
  return (
    <AuthShell
      title="Create your account"
      lead="Free to create. A plan is needed to chat."
      note="Early access: the PinAI team activates your plan, and no card is collected."
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/sign-in" className={authLink}>
            Sign in
          </Link>
        </p>
      }
    >
      <SignUpForm />
    </AuthShell>
  );
}
