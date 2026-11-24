"use client";

import { useId, useRef, useState } from "react";
import { sendJson } from "@/components/auth/api";
import { FormError } from "@/components/auth/form-error";
import { Switch, SegmentedControl } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { SavedNote } from "./saved-note";

type Prefs = { defaultModel?: string; sendOnEnter?: boolean; reasoningDefault?: boolean };

function Row({ id, label, hint, stack, children }: { id: string; label: string; hint: React.ReactNode; stack?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex gap-x-6 gap-y-3 border-t border-line py-4 first:border-t-0 first:pt-0", stack ? "flex-col" : "items-start justify-between")}>
      <div className="min-w-0">
        <p id={id} className="text-sm font-medium">
          {label}
        </p>
        <p className="mt-0.5 text-[13px] text-fg-3">{hint}</p>
      </div>
      <div className={cn("pt-0.5", stack ? "min-w-0" : "shrink-0")}>{children}</div>
    </div>
  );
}

/** Preferences save themselves on change; there is no save button. */
export function PreferencesForm({ initial, models }: { initial: Prefs; models: { slug: string; displayName: string }[] }) {
  const uid = useId();
  const [defaultModel, setDefaultModel] = useState(initial.defaultModel && models.some((m) => m.slug === initial.defaultModel) ? initial.defaultModel : "");
  const [sendOnEnter, setSendOnEnter] = useState(initial.sendOnEnter ?? true);
  const [reasoning, setReasoning] = useState(initial.reasoningDefault ?? true);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const req = useRef(0);

  async function save(next: { defaultModel: string; sendOnEnter: boolean; reasoning: boolean }) {
    const id = ++req.current;
    setError(null);
    setSaved(false);
    const res = await sendJson("/api/me/profile", { preferences: { defaultModel: next.defaultModel || undefined, sendOnEnter: next.sendOnEnter, reasoningDefault: next.reasoning } }, "PATCH");
    if (id !== req.current) return;
    if (res.ok) setSaved(true);
    else setError(res.message);
  }
  const cur = { defaultModel, sendOnEnter, reasoning };

  return (
    <div>
      <Row id={`${uid}-model`} label="Default model" hint="Used for new conversations." stack>
        <SegmentedControl
          label="Default model"
          className="max-w-full flex-wrap"
          value={defaultModel}
          onChange={(v) => {
            setDefaultModel(v);
            void save({ ...cur, defaultModel: v });
          }}
          options={[{ value: "", label: "First available" }, ...models.map((m) => ({ value: m.slug, label: m.displayName }))]}
        />
      </Row>
      <Row id={`${uid}-enter`} label="Send with Enter" hint="Off: Enter adds a line, Ctrl or Cmd + Enter sends.">
        <Switch
          checked={sendOnEnter}
          onChange={(v) => {
            setSendOnEnter(v);
            void save({ ...cur, sendOnEnter: v });
          }}
          label="Send with Enter"
        />
      </Row>
      <Row id={`${uid}-think`} label="Reasoning on by default" hint="Models that support it reason before answering. This uses more credit.">
        <Switch
          checked={reasoning}
          onChange={(v) => {
            setReasoning(v);
            void save({ ...cur, reasoning: v });
          }}
          label="Reasoning on by default"
        />
      </Row>
      <div className="mt-2 min-h-5">
        <FormError message={error} />
        <SavedNote show={saved} />
      </div>
    </div>
  );
}
