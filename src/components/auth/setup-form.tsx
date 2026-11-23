"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { sendJson } from "./api";
import { FormError } from "./form-error";
import { PasswordField } from "./password-field";

export function SetupForm() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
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
    const res = await sendJson("/api/auth/setup", { token, name, email, password });
    if (res.ok) {
      router.replace("/admin");
      router.refresh();
      return;
    }
    setBusy(false);
    setFields(res.fields);
    setError(res.message);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field label="Setup token" error={fields.token} hint={<>Run <code className="font-mono">pnpm admin:setup-token</code> on the server, or read <code className="font-mono">.data/setup-token</code>.</>}>
        {(p) => (
          <Input {...p} name="token" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} required autoFocus className="font-mono text-base sm:text-[13px]" />
        )}
      </Field>
      <Field label="Name" error={fields.name}>
        {(p) => <Input {...p} name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={80} className="text-base sm:text-sm" />}
      </Field>
      <Field label="Email" error={fields.email}>
        {(p) => (
          <Input {...p} name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} required className="text-base sm:text-sm" />
        )}
      </Field>
      <PasswordField label="Password" name="password" value={password} onChange={setPassword} error={fields.password} hint="At least 10 characters." autoComplete="new-password" />
      <FormError message={error} />
      <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        {busy ? "Creating administrator" : "Create administrator"}
      </Button>
    </form>
  );
}
