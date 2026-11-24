"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { sendJson } from "@/components/auth/api";
import { FormError } from "@/components/auth/form-error";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { SavedNote } from "./saved-note";

export function ProfileForm({ name: initial, email }: { name: string; email: string }) {
  const router = useRouter();
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const dirty = name.trim() !== initial;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setFields({ name: "Enter your name." });
      return;
    }
    setBusy(true);
    setError(null);
    setFields({});
    setSaved(false);
    const res = await sendJson("/api/me/profile", { name }, "PATCH");
    setBusy(false);
    if (res.ok) {
      setSaved(true);
      router.refresh();
      return;
    }
    setFields(res.fields);
    setError(res.message);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field label="Name" error={fields.name}>
        {(p) => <Input {...p} name="name" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} autoComplete="name" maxLength={80} className="text-base sm:text-sm" />}
      </Field>
      <Field label="Email" hint="Your email can't be changed here yet.">
        {(p) => <Input {...p} name="email" type="email" value={email} readOnly autoComplete="email" className="bg-surface-2 text-base text-fg-2 sm:text-sm" />}
      </Field>
      <FormError message={error} />
      <div className="flex items-center gap-3">
        {dirty || busy ? (
          <Button type="submit" variant="secondary" loading={busy}>
            Save name
          </Button>
        ) : null}
        <SavedNote show={saved} />
      </div>
    </form>
  );
}
