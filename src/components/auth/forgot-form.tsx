"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { sendJson } from "./api";
import { useAutoFocus } from "./use-autofocus";
import { FormError } from "./form-error";

export function ForgotForm() {
  const emailRef = useAutoFocus<HTMLInputElement>();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    const res = await sendJson("/api/auth/forgot-password", { email });
    setBusy(false);
    if (res.ok) {
      setSent(email.trim());
      return;
    }
    setFields(res.fields);
    setError(res.message);
  }

  if (sent) {
    return (
      <div role="status" className="space-y-3 border-t border-line pt-5">
        <p className="text-base font-medium">Check your inbox</p>
        <p className="text-sm text-fg-2">
          If an account exists for <span className="font-mono text-fg break-all">{sent}</span>, we have sent a link to reset the password. It
          expires in one hour.
        </p>
        <Button variant="ghost" size="sm" onClick={() => setSent(null)} className="-ml-2.5">
          Use a different email
        </Button>
      </div>
    );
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
      <FormError message={error} />
      <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        {busy ? "Sending" : "Send reset link"}
      </Button>
    </form>
  );
}
