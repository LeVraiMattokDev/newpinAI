"use client";

import { useId, useState } from "react";
import { sendJson } from "@/components/auth/api";
import { FormError } from "@/components/auth/form-error";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { SavedNote } from "./saved-note";

type Prefs = { defaultModel?: string; sendOnEnter?: boolean; reasoningDefault?: boolean };

function Row({ id, label, hint, children }: { id: string; label: string; hint: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 border-t border-line py-4 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p id={id} className="text-sm font-medium">
          {label}
        </p>
        <p className="mt-0.5 text-[13px] text-fg-3">{hint}</p>
      </div>
      <div className="shrink-0 pt-0.5">{children}</div>
    </div>
  );
}

export function PreferencesForm({ initial, models }: { initial: Prefs; models: { slug: string; displayName: string }[] }) {
  const uid = useId();
  const [defaultModel, setDefaultModel] = useState(initial.defaultModel && models.some((m) => m.slug === initial.defaultModel) ? initial.defaultModel : "");
  const [sendOnEnter, setSendOnEnter] = useState(initial.sendOnEnter ?? true);
  const [reasoning, setReasoning] = useState(initial.reasoningDefault ?? true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setSaved(false);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    const res = await sendJson("/api/me/profile", { preferences: { defaultModel: defaultModel || undefined, sendOnEnter, reasoningDefault: reasoning } }, "PATCH");
    setBusy(false);
    if (res.ok) setSaved(true);
    else setError(res.message);
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <Row id={`${uid}-model`} label="Default model" hint="Used for new conversations.">
          <select
            aria-labelledby={`${uid}-model`}
            value={defaultModel}
            onChange={(e) => touch(setDefaultModel)(e.target.value)}
            className={cn(
              "h-10 w-44 max-w-[45vw] rounded-[2px] border border-line-strong bg-surface px-2.5 text-base text-fg sm:h-9 sm:text-sm",
              "hover:border-fg-3 focus-visible:border-accent focus-visible:outline-none",
            )}
          >
            <option value="">First available</option>
            {models.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.displayName}
              </option>
            ))}
          </select>
        </Row>
        <Row id={`${uid}-enter`} label="Send with Enter" hint="Off: Enter adds a line, Ctrl or Cmd + Enter sends.">
          <Switch checked={sendOnEnter} onChange={touch(setSendOnEnter)} label="Send with Enter" />
        </Row>
        <Row id={`${uid}-think`} label="Thinking on by default" hint="Models that support it reason before answering. This uses more credit.">
          <Switch checked={reasoning} onChange={touch(setReasoning)} label="Thinking on by default" />
        </Row>
      </div>
      <FormError message={error} />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" loading={busy}>
          Save preferences
        </Button>
        <SavedNote show={saved} />
      </div>
    </form>
  );
}
