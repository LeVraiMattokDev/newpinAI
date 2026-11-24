"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { authLink } from "./auth-shell";
import { sendJson } from "./api";
import { useAutoFocus } from "./use-autofocus";
import { FormError } from "./form-error";
import { PasswordField } from "./password-field";

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const emailRef = useAutoFocus<HTMLInputElement>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    const res = await sendJson("/api/auth/sign-in", { email, password });
    if (res.ok) {
      router.replace(next);
      router.refresh();
      return;
    }
    setBusy(false);
    setFields(res.fields);
    setError(res.message);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field label="Email" error={fields.email}>
        {(p) => (
          <Input
            {...p}
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            ref={emailRef}
            className="text-base sm:text-sm"
          />
        )}
      </Field>
      <div>
        <PasswordField label="Password" name="password" value={password} onChange={setPassword} error={fields.password} autoComplete="current-password" />
        <p className="mt-2 text-[13px]">
          <Link href="/forgot-password" className={authLink}>
            Forgot your password?
          </Link>
        </p>
      </div>
      <FormError message={error} />
      <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        {busy ? "Signing in" : "Sign in"}
      </Button>
    </form>
  );
}
