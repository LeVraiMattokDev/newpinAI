"use client";

import { useState } from "react";
import { assignSubscription, reactivateUser, resetUserWeek, revokeSubscription, setAllowanceOverride, setUserRole, suspendUser } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ConfirmAction, Feedback, useAction } from "./use-action";
import { Notice, usd } from "./kit";

type Props = {
  userId: string;
  name: string;
  isSelf: boolean;
  role: "user" | "admin";
  status: "active" | "suspended";
  hasPlan: boolean;
  overrideMicros: number | null;
  planDefaultMicros: number;
  capacity: { active: number; limit: number; available: number };
};

const group = "grid gap-3 border-b border-line py-4 md:grid-cols-[200px_1fr] md:gap-8";

export function UserActions(p: Props) {
  const assign = useAction();
  const [note, setNote] = useState<string | null>(null);
  const allowance = useAction();
  const [value, setValue] = useState(p.overrideMicros === null ? "" : String(p.overrideMicros / 1e6));
  const parsed = value.trim() === "" ? null : Number(value);
  const invalid = parsed !== null && (!Number.isFinite(parsed) || parsed < 0);
  const nextRole = p.role === "admin" ? "user" : "admin";

  return (
    <div className="border-t border-line">
      <p role="status" aria-live="polite" className="min-h-5 pt-2 text-[13px] text-success">{note}</p>
      <div className={group}>
        <div>
          <h3 className="text-sm font-medium">Plan</h3>
          <p className="mt-0.5 text-[13px] text-fg-3">Manual plans are not billed (Stripe is not integrated).</p>
        </div>
        <div className="space-y-2">
          {p.hasPlan ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm">Active PinAI plan.</span>
              <ConfirmAction
                label="Revoke plan"
                danger
                title="Revoke this plan?"
                description={`${p.name} loses access to live models immediately. Their credit window is kept.`}
                confirmLabel="Revoke plan"
                onConfirm={() => revokeSubscription(p.userId)}
                okMessage="Plan revoked"
                onDone={setNote}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <p className="font-mono text-[13px] text-fg-2">
                Capacity: {p.capacity.active} of {p.capacity.limit} slots in use · {p.capacity.available} remaining
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" size="sm" loading={assign.pending} disabled={p.capacity.available === 0} onClick={() => assign.run(() => assignSubscription(p.userId), "Plan assigned")}>
                  Assign plan
                </Button>
                <Feedback error={assign.error} done={assign.done} />
              </div>
              {p.capacity.available === 0 ? <p className="text-[13px] text-danger">All plan slots are in use. Raise the provider’s subscriber limit first.</p> : null}
            </div>
          )}
        </div>
      </div>

      <div className={group}>
        <div>
          <h3 className="text-sm font-medium">Weekly allowance</h3>
          <p className="mt-0.5 text-[13px] text-fg-3">Plan default {usd(p.planDefaultMicros)}.</p>
        </div>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (invalid) return;
            void allowance.run(() => setAllowanceOverride(p.userId, parsed), parsed === null ? "Using plan default" : "Override saved");
          }}
        >
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Override, in dollars" hint={p.overrideMicros === null ? "Empty means the plan default." : `Current override ${usd(p.overrideMicros)}.`} error={invalid ? "Enter a non-negative amount." : null} className="w-56">
              {(f) => <Input {...f} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder={String(p.planDefaultMicros / 1e6)} className="font-mono" />}
            </Field>
            <Button type="submit" size="sm" variant="secondary" loading={allowance.pending} disabled={invalid} className="mb-[22px]">
              Save override
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={allowance.pending || p.overrideMicros === null}
              className="mb-[22px]"
              onClick={() => {
                setValue("");
                void allowance.run(() => setAllowanceOverride(p.userId, null), "Using plan default");
              }}
            >
              Reset to plan default
            </Button>
          </div>
          <Feedback error={allowance.error} done={allowance.done} />
        </form>
      </div>

      <div className={group}>
        <div>
          <h3 className="text-sm font-medium">Credit window</h3>
        </div>
        <div className="space-y-2">
          <p className="max-w-[60ch] text-sm text-fg-2">Weekly credits do not carry over. Starting a new week now sets used credit to $0.00 and a fresh seven-day window (for example after a support incident).</p>
          <ConfirmAction
            label="Start a new week now"
            title="Start a new credit week?"
            description={`${p.name}'s used credit resets to $0.00 and the window restarts now. This cannot be undone.`}
            confirmLabel="Start new week"
            onConfirm={() => resetUserWeek(p.userId)}
            okMessage="New week started"
          />
        </div>
      </div>

      <div className={group}>
        <div>
          <h3 className="text-sm font-medium">Access</h3>
        </div>
        <div className="space-y-3">
          {p.isSelf ? <Notice>This is your own account: you cannot suspend it or remove your own administrator role.</Notice> : null}
          <div className="flex flex-wrap items-center gap-3">
            {p.status === "active" ? (
              <ConfirmAction
                label="Suspend user"
                danger
                disabled={p.isSelf}
                title="Suspend this user?"
                description="They are signed out everywhere and cannot sign in or use PinAI until reactivated. Their data is kept."
                confirmLabel="Suspend"
                onConfirm={() => suspendUser(p.userId)}
                okMessage="User suspended"
                onDone={setNote}
              />
            ) : (
              <ConfirmAction
                label="Reactivate user"
                title="Reactivate this user?"
                description="They can sign in again. Their plan and credit window are unchanged."
                confirmLabel="Reactivate"
                onConfirm={() => reactivateUser(p.userId)}
                okMessage="User reactivated"
                onDone={setNote}
              />
            )}
            <ConfirmAction
              label={p.role === "admin" ? "Make regular user" : "Make administrator"}
              disabled={p.isSelf}
              danger={p.role === "user"}
              title={p.role === "admin" ? "Remove administrator role?" : "Grant administrator role?"}
              description={
                p.role === "admin"
                  ? "They lose access to this dashboard. PinAI always keeps at least one administrator."
                  : "Administrators can manage users, plans, provider credentials and settings. Grant this only to people you fully trust."
              }
              confirmLabel={`Set role: ${nextRole}`}
              onConfirm={() => setUserRole(p.userId, nextRole)}
              okMessage="Role updated"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
