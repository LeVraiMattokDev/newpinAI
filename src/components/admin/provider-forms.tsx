"use client";

import { createContext, useContext, useState } from "react";
import {
  connectMistral,
  disconnectProvider,
  replaceProviderKey,
  setProviderMode,
  setProviderPeriod,
  testProvider,
  updateProvider,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { StatusText } from "@/components/ui/misc";
import { SegmentedControl, Switch } from "@/components/ui/switch";
import type { ProviderAccountDTO } from "@/server/admin/service";
import { BudgetBar } from "./budget-bar";
import { Notice, Row, fmtDateTime, usd } from "./kit";
import { ConfirmAction, Feedback, useAction } from "./use-action";

type TestResult =
  | { ok: true; modelCount: number; catalog: { slug: string; providerModelId: string; available: boolean }[] }
  | { ok: false; error: string };

const TestCtx = createContext<{ result: TestResult | null; set: (r: TestResult | null) => void }>({ result: null, set: () => {} });

/** Keeps the last connection-test result alive across the connect → account panel transition. */
export function ProviderProvider({ children }: { children: React.ReactNode }) {
  const [result, set] = useState<TestResult | null>(null);
  return <TestCtx.Provider value={{ result, set }}>{children}</TestCtx.Provider>;
}

function TestResultView({ result }: { result: TestResult }) {
  if (!result.ok)
    return (
      <Notice tone="danger" className="mt-3">
        <p className="font-medium">Connection test failed</p>
        <p className="text-fg-2">{result.error}</p>
      </Notice>
    );
  return (
    <div className="mt-3 border-l-2 border-success py-1 pl-3 text-sm">
      <p className="font-medium text-success">Connection test passed: {result.modelCount} models accessible</p>
      <ul className="mt-1.5 space-y-0.5 font-mono text-[13px]">
        {result.catalog.map((c) => (
          <li key={c.slug} className="flex flex-wrap gap-x-3">
            <span className="text-fg-2">{c.providerModelId}</span>
            <StatusText tone={c.available ? "success" : "danger"}>{c.available ? "available" : "not available on this key"}</StatusText>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PERIODS = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
] as const satisfies { value: "weekly" | "monthly"; label: string }[];

/** A full-width radio row: native input (keyboard, screen readers) with a square marker that follows the system's flat style. */
function RadioRow({ name, value, checked, onChange, title, hint }: { name: string; value: string; checked: boolean; onChange: () => void; title: string; hint: string }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-start gap-3 border border-line px-3 py-2.5 has-[:checked]:border-fg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <span aria-hidden className="mt-0.5 grid size-4 shrink-0 place-items-center border border-line-strong bg-surface peer-checked:border-fg peer-checked:after:size-2 peer-checked:after:bg-fg peer-checked:after:content-['']" />
      <span>
        <span className="block text-sm">{title}</span>
        <span className="block text-[13px] text-fg-3">{hint}</span>
      </span>
    </label>
  );
}

const weeklyEquivalent = (budgetUsd: number, reserveUsd: number, period: "weekly" | "monthly") => {
  const usable = Math.max(0, budgetUsd - reserveUsd);
  return period === "weekly" ? usable : Math.floor(((usable * 7) / 30.44) * 100) / 100;
};

function CapacityLine({ max, allowanceUsd, budgetUsd, reserveUsd, period }: { max: number; allowanceUsd: number; budgetUsd: number; reserveUsd: number; period: "weekly" | "monthly" }) {
  const needed = max * allowanceUsd;
  const available = weeklyEquivalent(budgetUsd, reserveUsd, period);
  const over = needed > available;
  return (
    <p className={over ? "text-[13px] text-danger" : "text-[13px] text-fg-2"} aria-live="polite">
      <span className="font-mono">
        {max} plans × ${allowanceUsd} = ${needed} of ${available} available per week
      </span>
      {over ? " — over-allocated; the server will refuse this unless over-allocation is enabled in Settings." : ""}
      {period === "monthly" ? " (monthly budget converted to a weekly equivalent)." : ""}
    </p>
  );
}

// ─── Mode switch ─────────────────────────────────────────────────────────────

export function ModeSwitch({ mode, hasAccount }: { mode: "demo" | "live"; hasAccount: boolean }) {
  const target = mode === "demo" ? "live" : "demo";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <StatusText tone={mode === "demo" ? "warn" : "success"}>{mode === "demo" ? "Demo mode" : "Live mode"}</StatusText>
      <ConfirmAction
        label={`Switch to ${target}`}
        size="sm"
        variant="secondary"
        title={target === "live" ? "Switch to live mode?" : "Switch to demo mode?"}
        description={
          target === "live" ? (
            <>
              Replies will come from real models through your provider account and <strong>consume real credits</strong>.{" "}
              {hasAccount ? "Make sure the connection test passes first." : "No provider account is connected yet, so requests will fail until you connect one."}
            </>
          ) : (
            "Replies will come from the built-in demo provider, not real models. No real credits are consumed."
          )
        }
        confirmLabel={`Switch to ${target}`}
        onConfirm={() => setProviderMode(target)}
        okMessage={`Now in ${target} mode`}
      />
    </div>
  );
}

// ─── Connect form ────────────────────────────────────────────────────────────

export function HowToGetKey() {
  return (
    <div className="grid gap-6 text-sm md:grid-cols-2">
      <div>
        <h3 className="font-medium">Personal plan key (Le Chat / Vibe subscription)</h3>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-fg-2">
          <li>Open Mistral Le Chat and sign in with the account that holds your plan.</li>
          <li>Go to Code, then Vibe settings.</li>
          <li>Create an API key tied to your plan and copy it once.</li>
        </ol>
      </div>
      <div>
        <h3 className="font-medium">Commercial API key (La Plateforme)</h3>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-fg-2">
          <li>
            Open <span className="font-mono">console.mistral.ai</span> and sign in to your organisation.
          </li>
          <li>Set up billing (pay-as-you-go or Scale plan; the free tier has no API access).</li>
          <li>Go to API keys, create a key and copy it once.</li>
        </ol>
      </div>
      <Notice tone="warn" className="max-w-[68ch] md:col-span-2">
        <strong>Terms limitation.</strong> Mistral’s consumer terms limit a personal Le Chat or Vibe plan to your own individual use: you may not share the account or combine it with a product offered to other people. PinAI therefore keeps
        personal plan keys <strong>admin-only</strong>: only your own requests use them. Serving subscribers requires a commercial La Plateforme key that you confirm is covered by Mistral’s commercial terms.
      </Notice>
    </div>
  );
}

export function ConnectForm({ planAllowanceUsd }: { planAllowanceUsd: number }) {
  const { pending, error, run } = useAction();
  const { result, set } = useContext(TestCtx);
  const [label, setLabel] = useState("Mistral");
  const [apiKey, setApiKey] = useState("");
  const [type, setType] = useState<"plan_key" | "api_key">("plan_key");
  const [budget, setBudget] = useState("300");
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");
  const [reserve, setReserve] = useState("100");
  const [max, setMax] = useState("10");
  const [baseUrl, setBaseUrl] = useState("https://api.mistral.ai");
  const [touched, setTouched] = useState(false);

  const nBudget = Number(budget);
  const nReserve = Number(reserve);
  const nMax = Number(max);
  const errs = {
    label: label.trim() ? null : "Give the account a label.",
    apiKey: apiKey.trim().length >= 10 ? null : "Paste the full API key.",
    budget: Number.isFinite(nBudget) && nBudget >= 0 && budget.trim() !== "" ? null : "Enter an amount in dollars.",
    reserve: Number.isFinite(nReserve) && nReserve >= 0 && reserve.trim() !== "" ? (nReserve > nBudget ? "The reserve cannot exceed the budget." : null) : "Enter an amount in dollars.",
    max: Number.isInteger(nMax) && nMax >= 0 ? null : "Enter a whole number.",
    baseUrl: /^https:\/\/\S+$/.test(baseUrl.trim()) || baseUrl.trim() === "" ? null : "Must start with https://",
  };
  const valid = Object.values(errs).every((e) => !e);
  const show = <K extends keyof typeof errs>(k: K) => (touched ? errs[k] : null);

  return (
    <form
      className="max-w-2xl space-y-5"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setTouched(true);
        if (!valid) return;
        set(null);
        const r = await run(
          () => connectMistral({ label: label.trim(), apiKey, credentialType: type, baseUrl: baseUrl.trim(), budgetUsd: nBudget, reserveUsd: nReserve, budgetPeriod: period, maxActiveSubscriptions: nMax }),
          "Account connected",
        );
        if (r.ok) {
          set(r.data.test);
          setApiKey("");
        }
      }}
    >
      <Field label="Label" error={show("label")}>
        {(f) => <Input {...f} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} />}
      </Field>
      <Field label="API key" error={show("apiKey")} hint="Stored encrypted. It is never shown again; only the last four characters are kept as a hint.">
        {(f) => <Input {...f} type="password" autoComplete="off" spellCheck={false} value={apiKey} onChange={(e) => setApiKey(e.target.value)} className="font-mono" />}
      </Field>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Credential type</legend>
        {(
          [
            ["plan_key", "Personal plan key (Le Chat / Vibe subscription): admin-only use", "Only your own requests will use it. It can never serve subscribers."],
            ["api_key", "Commercial API key (La Plateforme): can serve subscribers", "Requires a separate confirmation before it is opened to subscribers."],
          ] as const
        ).map(([v, title, hint]) => (
          <RadioRow key={v} name="credentialType" value={v} checked={type === v} onChange={() => setType(v)} title={title} hint={hint} />
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Budget (USD)" error={show("budget")}>
          {(f) => <Input {...f} inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} className="font-mono" />}
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Budget period</p>
          <SegmentedControl label="Budget period" value={period} onChange={setPeriod} options={PERIODS} className="h-10 items-stretch sm:h-9 [&>button]:h-auto" />
        </div>
        <p className="text-[13px] text-fg-3 sm:col-span-2">
          Mistral describes Vibe plan budgets as <strong>monthly</strong>. Check your real quota in Mistral’s admin panel and configure it here; there is no API to read it.
        </p>
        <Field label="Reserve (USD)" error={show("reserve")} hint="Held back from subscribers for tests and incidents.">
          {(f) => <Input {...f} inputMode="decimal" value={reserve} onChange={(e) => setReserve(e.target.value)} className="font-mono" />}
        </Field>
        <Field label="Max active subscriptions" error={show("max")}>
          {(f) => <Input {...f} inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} className="font-mono" />}
        </Field>
      </div>
      {Number.isFinite(nBudget) && Number.isFinite(nReserve) && Number.isInteger(nMax) ? (
        <CapacityLine max={nMax} allowanceUsd={planAllowanceUsd} budgetUsd={nBudget} reserveUsd={nReserve} period={period} />
      ) : null}

      <details className="border-y border-line py-2">
        <summary className="cursor-pointer text-sm font-medium">Advanced</summary>
        <div className="pt-3">
          <Field label="API base URL" error={show("baseUrl")} hint="Leave as is unless you use a regional or proxied endpoint. Must be https.">
            {(f) => <Input {...f} value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className="font-mono" />}
          </Field>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" loading={pending}>
          Connect and test
        </Button>
        <Feedback error={error} />
      </div>
      {result ? <TestResultView result={result} /> : null}
    </form>
  );
}

// ─── Account panel ───────────────────────────────────────────────────────────

const labelCls = "grid gap-3 border-b border-line py-4 md:grid-cols-[200px_1fr] md:gap-8";

function toLocalDateInput(iso: string) {
  return iso.slice(0, 10);
}

export function AccountPanel({ a, planAllowanceUsd, mode }: { a: ProviderAccountDTO; planAllowanceUsd: number; mode: "demo" | "live" }) {
  const { result, set } = useContext(TestCtx);
  const test = useAction();
  const toggle = useAction();
  const budgetAct = useAction();
  const replaceAct = useAction();
  const openAct = useAction();
  const periodAct = useAction();

  const [budget, setBudget] = useState(String(a.budget / 1e6));
  const [reserve, setReserve] = useState(String(a.reserve / 1e6));
  const [period, setPeriod] = useState<"weekly" | "monthly">(a.budgetPeriod);
  const [max, setMax] = useState(String(a.maxActiveSubscriptions));
  const [newKey, setNewKey] = useState("");
  const [newType, setNewType] = useState<"plan_key" | "api_key">(a.credentialType);
  const [confirmCommercial, setConfirmCommercial] = useState(false);
  const [startDate, setStartDate] = useState(toLocalDateInput(a.periodStart));
  const [usedSoFar, setUsedSoFar] = useState(String(a.periodUsed / 1e6));

  const nB = Number(budget);
  const nR = Number(reserve);
  const nM = Number(max);
  const budgetValid = Number.isFinite(nB) && Number.isFinite(nR) && nB >= 0 && nR >= 0 && nR <= nB && Number.isInteger(nM) && nM >= 0;
  const remaining = Math.max(0, a.budget - a.periodUsed - a.periodReserved);
  const isPlanKey = a.credentialType === "plan_key";
  const statusTone = a.status === "ok" ? "success" : a.status === "error" ? "danger" : "neutral";
  const statusWord = a.status === "ok" ? "Connected" : a.status === "error" ? "Connection error" : "Not yet tested";

  return (
    <div className="border-t border-line">
      <div className={labelCls}>
        <h3 className="text-sm font-medium">Account</h3>
        <div>
          <dl>
            <Row label="Label">{a.label}</Row>
            <Row label="Status">
              <StatusText tone={!a.enabled ? "neutral" : statusTone}>{a.enabled ? statusWord : "Disabled"}</StatusText>
            </Row>
            <Row label="API key" note="Never re-displayed">{a.secretHint}</Row>
            <Row label="Credential type" note={isPlanKey ? "Admin-only: cannot serve subscribers" : "Can serve subscribers once opened below"}>
              {isPlanKey ? "Personal plan key" : "Commercial API key"}
            </Row>
            <Row label="Base URL">{a.baseUrl}</Row>
            <Row label="Last checked">{fmtDateTime(a.lastCheckedAt)}</Row>
            <Row label="Last error" accent={Boolean(a.lastError)}>
              {a.lastError ?? "none"}
            </Row>
          </dl>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              size="sm"
              variant="secondary"
              loading={test.pending}
              onClick={async () => {
                const r = await test.run(() => testProvider(a.id), "Test complete");
                if (r.ok) set(r.data);
              }}
            >
              Test connection
            </Button>
            <Feedback error={test.error} done={test.done} />
          </div>
          {result ? <TestResultView result={result} /> : null}
        </div>
      </div>

      <div className={labelCls}>
        <div>
          <h3 className="text-sm font-medium">Replace key</h3>
          <p className="mt-0.5 text-[13px] text-fg-3">The old key is discarded and the new one is tested.</p>
        </div>
        <form
          className="max-w-md space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await replaceAct.run(() => replaceProviderKey(a.id, newKey, newType), "Key replaced");
            if (r.ok) {
              set(r.data);
              setNewKey("");
            }
          }}
        >
          <Field label="New API key">{(f) => <Input {...f} type="password" autoComplete="off" spellCheck={false} value={newKey} onChange={(e) => setNewKey(e.target.value)} className="font-mono" />}</Field>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Credential type of the new key</p>
            <SegmentedControl
              label="Credential type of the new key"
              className="max-w-full flex-wrap"
              value={newType}
              onChange={setNewType}
              options={[
                { value: "plan_key", label: "Personal plan key" },
                { value: "api_key", label: "Commercial API key" },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" variant="secondary" loading={replaceAct.pending} disabled={newKey.trim().length < 10}>
              Replace key
            </Button>
            <Feedback error={replaceAct.error} done={replaceAct.done} />
          </div>
        </form>
      </div>

      <div className={labelCls}>
        <div>
          <h3 className="text-sm font-medium">Budget and capacity</h3>
          <p className="mt-0.5 text-[13px] text-fg-3">Configured by you. PinAI tracks usage locally.</p>
        </div>
        <form
          className="max-w-xl space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void budgetAct.run(() => updateProvider(a.id, { budgetUsd: nB, reserveUsd: nR, budgetPeriod: period, maxActiveSubscriptions: nM }), "Budget saved");
          }}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Budget (USD)">{(f) => <Input {...f} inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} className="font-mono" />}</Field>
            <Field label="Reserve (USD)">{(f) => <Input {...f} inputMode="decimal" value={reserve} onChange={(e) => setReserve(e.target.value)} className="font-mono" />}</Field>
            <Field label="Max active plans">{(f) => <Input {...f} inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} className="font-mono" />}</Field>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Budget period</p>
            <SegmentedControl label="Budget period" value={period} onChange={setPeriod} options={PERIODS} />
          </div>
          {budgetValid ? <CapacityLine max={nM} allowanceUsd={planAllowanceUsd} budgetUsd={nB} reserveUsd={nR} period={period} /> : <p className="text-[13px] text-danger">Check the figures: the reserve cannot exceed the budget.</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" variant="secondary" loading={budgetAct.pending} disabled={!budgetValid}>
              Save budget
            </Button>
            <Feedback error={budgetAct.error} done={budgetAct.done} />
          </div>
        </form>
      </div>

      <div className={labelCls}>
        <div>
          <h3 className="text-sm font-medium">Subscriber access</h3>
        </div>
        <div className="max-w-xl space-y-3">
          <div className="flex items-center gap-3">
            <Switch
              label="Open live models to subscribers"
              checked={a.allowSubscribers}
              disabled={isPlanKey || openAct.pending || (!a.allowSubscribers && !confirmCommercial)}
              onChange={(v) => void openAct.run(() => updateProvider(a.id, { allowSubscribers: v, confirmCommercialUse: v ? confirmCommercial : undefined }), v ? "Opened to subscribers" : "Closed to subscribers")}
            />
            <span className="text-sm">Open live models to subscribers</span>
            <Feedback error={openAct.error} done={openAct.done} />
          </div>
          {isPlanKey ? (
            <Notice tone="warn">A personal plan key cannot serve other users: Mistral’s consumer terms prohibit sharing or reselling subscription access. Replace it with a commercial La Plateforme API key to enable this.</Notice>
          ) : !a.allowSubscribers ? (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={confirmCommercial} onChange={(e) => setConfirmCommercial(e.target.checked)} className="mt-1 accent-[var(--accent)]" />
              This key is covered by Mistral’s commercial terms for serving my users
            </label>
          ) : (
            <p className="text-[13px] text-fg-3">Subscribers with a plan can use this account in live mode.</p>
          )}
        </div>
      </div>

      <div className={labelCls}>
        <div>
          <h3 className="text-sm font-medium">Current period</h3>
          <p className="mt-0.5 text-[13px] text-fg-3">
            {a.budgetPeriod === "weekly" ? "Weekly" : "Monthly"} · {fmtDateTime(a.periodStart)} to {fmtDateTime(a.periodEnd)}
          </p>
        </div>
        <div className="max-w-xl">
          <dl>
            <Row label="Used">{usd(a.periodUsed)}</Row>
            <Row label="Reserved (in flight)">{usd(a.periodReserved)}</Row>
            <Row label="Remaining">{usd(remaining)}</Row>
            <Row label="Period ends">{fmtDateTime(a.periodEnd)}</Row>
          </dl>
          <BudgetBar className="mt-4" budget={a.budget} used={a.periodUsed} reserved={a.periodReserved} reserve={a.reserve} />
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const start = new Date(`${startDate}T00:00:00.000Z`);
              if (Number.isNaN(start.getTime())) return;
              void periodAct.run(() => setProviderPeriod(a.id, start.toISOString(), usedSoFar.trim() === "" ? undefined : Number(usedSoFar)), "Period aligned");
            }}
          >
            <h4 className="text-sm font-medium">Align period</h4>
            <p className="text-[13px] text-fg-3">Mistral offers no API to read remaining quota. Check the plan renewal date and usage in Mistral’s admin panel, then enter them here so the local ledger matches.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Period start (UTC)">{(f) => <Input {...f} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="font-mono" />}</Field>
              <Field label="Already used (USD)">{(f) => <Input {...f} inputMode="decimal" value={usedSoFar} onChange={(e) => setUsedSoFar(e.target.value)} className="font-mono" />}</Field>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="sm" variant="secondary" loading={periodAct.pending} disabled={!startDate}>
                Align period
              </Button>
              <Feedback error={periodAct.error} done={periodAct.done} />
            </div>
          </form>
        </div>
      </div>

      <div className={labelCls}>
        <h3 className="text-sm font-medium">Danger zone</h3>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm">Account is {a.enabled ? "enabled" : "disabled"}.</span>
            <Switch label="Account enabled" checked={a.enabled} disabled={toggle.pending} onChange={(v) => void toggle.run(() => updateProvider(a.id, { enabled: v }), v ? "Enabled" : "Disabled")} />
            <Feedback error={toggle.error} done={toggle.done} />
          </div>
          {mode === "live" ? <p className="text-[13px] text-warn">PinAI is in live mode: disabling or disconnecting this account makes live requests fail.</p> : null}
          <ConfirmAction
            label="Disconnect"
            danger
            title="Disconnect this provider account?"
            description="The stored key and the account's period tracking are deleted permanently. Type the account label to confirm."
            confirmLabel="Disconnect"
            requireText={a.label}
            onConfirm={() => disconnectProvider(a.id)}
            okMessage="Disconnected"
          />
        </div>
      </div>
    </div>
  );
}
