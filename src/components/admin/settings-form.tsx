"use client";

import { useState } from "react";
import { updatePlanSettings } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { StatusText } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { Notice } from "./kit";
import { ConfirmAction, Feedback, useAction } from "./use-action";

const row = "grid gap-3 border-b border-line py-5 md:grid-cols-[240px_1fr] md:gap-8";

export function SettingsForm({ allowanceUsd, signupsEnabled, allowOvercommit, priceCents }: { allowanceUsd: number; signupsEnabled: boolean; allowOvercommit: boolean; priceCents: number }) {
  const a = useAction();
  const s = useAction();
  const [val, setVal] = useState(String(allowanceUsd));
  const n = Number(val);
  const invalid = !Number.isFinite(n) || n < 0 || n > 1000 || val.trim() === "";
  return (
    <div className="border-t border-line">
      <div className={row}>
        <div>
          <h2 className="text-sm font-medium">Weekly allowance per plan</h2>
          <p className="mt-0.5 text-[13px] text-fg-3">Credit each subscriber gets per week. It does not carry over. Applies to everyone without a per-user override.</p>
        </div>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!invalid) void a.run(() => updatePlanSettings({ weeklyAllowanceUsd: n }), "Allowance saved");
          }}
        >
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Dollars per week" error={invalid ? "Enter an amount from 0 to 1000." : null} className="w-48">
              {(f) => <Input {...f} inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} className="font-mono" />}
            </Field>
            <Button type="submit" size="md" variant="secondary" loading={a.pending} disabled={invalid || n === allowanceUsd}>
              Save
            </Button>
          </div>
          <Feedback error={a.error} done={a.done} />
          <p className="text-[13px] text-fg-3">Provider capacity is checked against this figure when you change the subscriber limit.</p>
        </form>
      </div>

      <div className={row}>
        <div>
          <h2 className="text-sm font-medium">Sign-ups</h2>
          <p className="mt-0.5 text-[13px] text-fg-3">When closed, new accounts cannot be created. Existing users are unaffected.</p>
        </div>
        <div className="flex items-center gap-3">
          <Switch label="Sign-ups open" checked={signupsEnabled} disabled={s.pending} onChange={(v) => void s.run(() => updatePlanSettings({ signupsEnabled: v }), v ? "Sign-ups opened" : "Sign-ups closed")} />
          <span className="text-sm">{signupsEnabled ? "Open" : "Closed"}</span>
          <Feedback error={s.error} done={s.done} />
        </div>
      </div>

      <div className={row}>
        <div>
          <h2 className="flex flex-wrap items-center gap-x-3 text-sm font-medium">
            Allow over-allocation
            <StatusText tone="danger">Danger</StatusText>
          </h2>
          <p className="mt-0.5 text-[13px] text-fg-3">Off by default.</p>
        </div>
        <OvercommitControl on={allowOvercommit} />
      </div>

      <div className={row}>
        <div>
          <h2 className="text-sm font-medium">Plan price</h2>
          <p className="mt-0.5 text-[13px] text-fg-3">Read-only.</p>
        </div>
        <div className="space-y-2">
          <p className="font-mono text-sm">${(priceCents / 100).toFixed(2)} / month</p>
          <Notice>Billing is not integrated yet: Stripe will plug in later and manage this price. Until then plans are assigned manually and nothing is charged, so revenue figures in the overview are theoretical.</Notice>
        </div>
      </div>
    </div>
  );
}

function OvercommitControl({ on }: { on: boolean }) {
  const { pending, error, done, run } = useAction();
  return (
    <div className="max-w-[68ch] space-y-3">
      <p className="text-sm text-fg-2">
        Normally the server refuses a subscriber limit whose weekly allowances exceed the provider budget (after the reserve). With over-allocation on, you can sell more credit than the provider can cover: if everyone spends their allowance, the
        provider budget runs out and requests fail for everyone.
      </p>
      {on ? (
        <div className="flex flex-wrap items-center gap-3">
          <StatusText tone="danger">Over-allocation is on</StatusText>
          <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => updatePlanSettings({ allowOvercommit: false }), "Over-allocation disabled")}>
            Turn off
          </Button>
          <Feedback error={error} done={done} />
        </div>
      ) : (
        <ConfirmAction
          label="Enable over-allocation"
          variant="danger"
          danger
          title="Enable over-allocation?"
          description="Plans may then promise more weekly credit than the provider budget can pay for. A shortfall is paid by you, and requests will fail once the budget is spent."
          confirmLabel="Enable over-allocation"
          onConfirm={() => updatePlanSettings({ allowOvercommit: true })}
          okMessage="Over-allocation enabled"
        />
      )}
    </div>
  );
}
