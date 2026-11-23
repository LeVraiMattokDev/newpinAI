"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { authLink } from "./auth-shell";
import { sendJson } from "./api";
import { FormError } from "./form-error";
import { PasswordField } from "./password-field";

export function ResetForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [dead, setDead] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 10) {
      setFields({ password: "Use at least 10 characters." });
      return;
    }
    setBusy(true);
    setError(null);
    setFields({});
    const res = await sendJson("/api/auth/reset-password", { token, password });
    setBusy(false);
    if (res.ok) {
      setDone(true);
      return;
    }
    setFields(res.fields);
    // No field-level issue means the link itself was refused (invalid, used or expired).
    if (!res.fields.password && res.code === "invalid_input") setDead(true);
    setError(res.message);
  }

  if (done) {
    return (
      <div role="status" className="space-y-4 border-t border-line pt-5">
        <p className="text-base font-medium">Password updated</p>
        <p className="text-sm text-fg-2">You can now sign in with your new password.</p>
        <Link href="/sign-in" className={buttonClasses("primary", "lg", "w-full")}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <PasswordField label="New password" name="password" value={password} onChange={setPassword} error={fields.password} hint="At least 10 characters." autoComplete="new-password" />
      <FormError message={error} />
      {dead ? (
        <p className="text-sm text-fg-2">
          <Link href="/forgot-password" className={authLink}>
            Request a new link
          </Link>
        </p>
      ) : null}
      <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        {busy ? "Saving" : "Set new password"}
      </Button>
    </form>
  );
}
