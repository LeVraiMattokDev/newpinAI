"use client";

import { useState } from "react";
import { sendJson } from "@/components/auth/api";
import { FormError } from "@/components/auth/form-error";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { SavedNote } from "./saved-note";

export function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setError(null);
    const local: Record<string, string> = {};
    if (!current) local.currentPassword = "Enter your current password.";
    if (next.length < 10) local.newPassword = "Use at least 10 characters.";
    setFields(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    const res = await sendJson("/api/me/password", { currentPassword: current, newPassword: next });
    setBusy(false);
    if (res.ok) {
      setCurrent("");
      setNext("");
      setSaved(true);
      return;
    }
    if (res.fields.currentPassword || res.fields.newPassword) setFields(res.fields);
    else if (/current/i.test(res.message)) setFields({ currentPassword: res.message });
    else setError(res.message);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <PasswordField label="Current password" name="currentPassword" value={current} onChange={setCurrent} error={fields.currentPassword} autoComplete="current-password" />
      <PasswordField label="New password" name="newPassword" value={next} onChange={setNext} error={fields.newPassword} hint="At least 10 characters." autoComplete="new-password" />
      <FormError message={error} />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="secondary" loading={busy} disabled={!current || next.length < 10}>
          Change password
        </Button>
        <SavedNote show={saved} text="Password changed" />
      </div>
    </form>
  );
}
