"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { sendJson } from "./api";
import { useAutoFocus } from "./use-autofocus";
import { FormError } from "./form-error";
import { PasswordField } from "./password-field";

export function SignUpForm() {
  const router = useRouter();
  const nameRef = useAutoFocus<HTMLInputElement>();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const local: Record<string, string> = {};
    if (!name.trim()) local.name = "Enter your name.";
    if (password.length < 10) local.password = "Use at least 10 characters.";
    if (Object.keys(local).length) {
      setFields(local);
      return;
    }
    setFields({});
    setBusy(true);
    const res = await sendJson("/api/auth/sign-up", { name, email, password });
    if (res.ok) {
      router.replace("/chat");
      router.refresh();
      return;
    }
    setBusy(false);
    setFields(res.fields);
    if (res.code === "conflict") setFields({ email: res.message });
    else setError(res.message);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field label="Name" error={fields.name}>
        {(p) => (
          <Input {...p} name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required ref={nameRef} maxLength={80} className="text-base sm:text-sm" />
        )}
      </Field>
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
            className="text-base sm:text-sm"
          />
        )}
      </Field>
      <PasswordField
        label="Password"
        name="password"
        value={password}
        onChange={setPassword}
        error={fields.password}
        hint="At least 10 characters."
        autoComplete="new-password"
      />
      <FormError message={error} />
      <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        {busy ? "Creating account" : "Create account"}
      </Button>
      <p className="text-[13px] text-fg-3">
        By creating an account you agree to the{" "}
        <a href="/terms" className="underline hover:text-fg">
          terms
        </a>{" "}
        and{" "}
        <a href="/privacy" className="underline hover:text-fg">
          privacy notice
        </a>
        .
      </p>
    </form>
  );
}
