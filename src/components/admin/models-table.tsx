"use client";

import { X } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { testModel, updateModel } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { StatusText } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import type { listModelsWithStats } from "@/server/admin/service";
import { Row, TableWrap, Td, Th, usd } from "./kit";
import { Feedback, useAction } from "./use-action";

type M = Awaited<ReturnType<typeof listModelsWithStats>>[number];
type TestOut = { ok: boolean; demo: boolean; latencyMs: number; reply: string; usageReported: boolean; inputTokens: number; outputTokens: number; cost: number; error: string | null };

// Each price at its own minimal precision (two decimals, up to four when needed): $0.30 / $0.007 / $1.20.
const price = (v: number) => `$${(v / 1e6).toFixed(4).replace(/(\.\d{2})(\d*?)0+$/, "$1$2")}`;
const prices = (m: M) => [m.inputPrice, m.cachedInputPrice, m.outputPrice].map(price).join(" / ");

function Avail({ v }: { v: boolean | null }) {
  return v === null ? <span className="text-fg-3">unknown</span> : <StatusText tone={v ? "success" : "danger"}>{v ? "yes" : "no"}</StatusText>;
}

function EnabledSwitch({ m }: { m: M }) {
  const { pending, error, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <Switch label={`${m.displayName} enabled`} checked={m.enabled} disabled={pending} onChange={(v) => void run(() => updateModel(m.id, { enabled: v }), v ? "Enabled" : "Disabled")} />
      {error ? <span className="max-w-[28ch] truncate text-[13px] text-danger" title={error}>{error}</span> : null}
    </span>
  );
}

export function ModelsTable({ models, mode }: { models: M[]; mode: "demo" | "live" }) {
  const [editId, setEditId] = useState<string | null>(null);
  const editing = models.find((m) => m.id === editId) ?? null;
  return (
    <>
      <TableWrap label="Models" className="hidden md:block">
        <thead>
          <tr>
            <Th>Model</Th>
            <Th>Enabled</Th>
            <Th right>In / cached / out per 1M</Th>
            <Th right>Max out</Th>
            <Th>Reasoning off / on</Th>
            <Th>At provider</Th>
            <Th right>Req 7d</Th>
            <Th right>Cost 7d</Th>
            <Th right>Failed</Th>
            <Th right>Prov. errors</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <tr key={m.id} className={m.id === editId ? "bg-surface-2/60" : "hover:bg-surface-2/40"}>
              <Td className="h-12">
                <span className="block font-medium">{m.displayName}</span>
                <span className="block font-mono text-xs text-fg-3">{m.providerModelId}</span>
              </Td>
              <Td>
                <EnabledSwitch m={m} />
              </Td>
              <Td right mono>{prices(m)}</Td>
              <Td right mono>{m.maxOutputTokens.toLocaleString("en-US")}</Td>
              <Td mono>
                {m.reasoning.off ?? "—"} / {m.reasoning.on ?? "—"}
              </Td>
              <Td>
                <Avail v={m.availableAtProvider} />
              </Td>
              <Td right mono>{m.stats7d.requests}</Td>
              <Td right mono>{usd(m.stats7d.cost)}</Td>
              <Td right mono>{m.stats7d.failures}</Td>
              <Td right mono>{m.stats7d.providerErrors}</Td>
              <Td right>
                <Button size="sm" variant="ghost" aria-label={`Edit ${m.displayName}`} onClick={() => setEditId(m.id)}>
                  Edit
                </Button>
              </Td>
            </tr>
          ))}
        </tbody>
      </TableWrap>

      {/* Below md: one definition list per model. */}
      <ul aria-label="Models" className="md:hidden">
        {models.map((m) => (
          <li key={m.id} className="border-t border-line py-4 first:border-t-0 first:pt-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{m.displayName}</p>
                <p className="truncate font-mono text-xs text-fg-3">{m.providerModelId}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <EnabledSwitch m={m} />
                <Button size="sm" variant="secondary" aria-label={`Edit ${m.displayName}`} onClick={() => setEditId(m.id)}>
                  Edit
                </Button>
              </div>
            </div>
            <dl className="mt-3 border-t border-line">
              <Row label="In / cached / out per 1M">{prices(m)}</Row>
              <Row label="Max output">{m.maxOutputTokens.toLocaleString("en-US")}</Row>
              <Row label="Reasoning off / on">
                {m.reasoning.off ?? "—"} / {m.reasoning.on ?? "—"}
              </Row>
              <Row label="At provider">
                <Avail v={m.availableAtProvider} />
              </Row>
              <Row label="Requests, 7 days">{m.stats7d.requests}</Row>
              <Row label="Cost, 7 days">{usd(m.stats7d.cost)}</Row>
              <Row label="Failed / provider errors">
                {m.stats7d.failures} / {m.stats7d.providerErrors}
              </Row>
            </dl>
          </li>
        ))}
      </ul>
      {editing ? <EditPanel key={editing.id} m={editing} mode={mode} onClose={() => setEditId(null)} /> : null}
    </>
  );
}

function EditPanel({ m, mode, onClose }: { m: M; mode: "demo" | "live"; onClose: () => void }) {
  const save = useAction();
  const test = useAction();
  const [out, setOut] = useState<TestOut | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const [f, setF] = useState({
    displayName: m.displayName,
    description: m.description,
    providerModelId: m.providerModelId,
    input: String(m.inputPrice / 1e6),
    cached: String(m.cachedInputPrice / 1e6),
    output: String(m.outputPrice / 1e6),
    maxOut: String(m.maxOutputTokens),
    rOff: m.reasoning.off ?? "",
    rOn: m.reasoning.on ?? "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => {
    headRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const nums = { input: Number(f.input), cached: Number(f.cached), output: Number(f.output), maxOut: Number(f.maxOut) };
  const errs = {
    displayName: f.displayName.trim() ? null : "Required.",
    providerModelId: f.providerModelId.trim() ? null : "Required.",
    input: Number.isFinite(nums.input) && nums.input >= 0 && f.input.trim() !== "" ? null : "Dollars, 0 or more.",
    cached: Number.isFinite(nums.cached) && nums.cached >= 0 && f.cached.trim() !== "" ? null : "Dollars, 0 or more.",
    output: Number.isFinite(nums.output) && nums.output >= 0 && f.output.trim() !== "" ? null : "Dollars, 0 or more.",
    maxOut: Number.isInteger(nums.maxOut) && nums.maxOut >= 256 && nums.maxOut <= 131072 ? null : "256 to 131,072.",
  };
  const valid = Object.values(errs).every((e) => !e);

  return (
    <>
      <div aria-hidden onClick={onClose} className="fixed inset-0 z-30 bg-[var(--scrim)] md:hidden" />
      <aside
        aria-label={`Edit ${m.displayName}`}
        className="fixed inset-0 z-40 flex flex-col overflow-hidden border-line bg-surface md:inset-y-0 md:right-0 md:left-auto md:w-[440px] md:border-l"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 ref={headRef} tabIndex={-1} className="truncate text-base font-semibold outline-none">
              {m.displayName}
            </h2>
            <p className="truncate font-mono text-xs text-fg-3">{m.slug}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close panel" className="-m-1 grid size-8 shrink-0 place-items-center text-fg-3 hover:text-fg">
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 space-y-8 overflow-y-auto px-5 py-5">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!valid) return;
              void save.run(
                () =>
                  updateModel(m.id, {
                    displayName: f.displayName.trim(),
                    description: f.description.trim(),
                    providerModelId: f.providerModelId.trim(),
                    inputPriceUsd: nums.input,
                    cachedInputPriceUsd: nums.cached,
                    outputPriceUsd: nums.output,
                    maxOutputTokens: nums.maxOut,
                    reasoningOff: f.rOff.trim() || null,
                    reasoningOn: f.rOn.trim() || null,
                  }),
                "Model saved",
              );
            }}
          >
            <Field label="Display name" error={errs.displayName}>{(p) => <Input {...p} value={f.displayName} onChange={set("displayName")} maxLength={60} />}</Field>
            <Field label="Description">{(p) => <Textarea {...p} value={f.description} onChange={set("description")} maxLength={300} className="min-h-16" />}</Field>
            <Field label="Provider model id" error={errs.providerModelId} hint="Exact identifier at the provider.">
              {(p) => <Input {...p} value={f.providerModelId} onChange={set("providerModelId")} className="font-mono" />}
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="In / 1M ($)" error={errs.input}>{(p) => <Input {...p} inputMode="decimal" value={f.input} onChange={set("input")} className="font-mono" />}</Field>
              <Field label="Cached / 1M" error={errs.cached}>{(p) => <Input {...p} inputMode="decimal" value={f.cached} onChange={set("cached")} className="font-mono" />}</Field>
              <Field label="Out / 1M ($)" error={errs.output}>{(p) => <Input {...p} inputMode="decimal" value={f.output} onChange={set("output")} className="font-mono" />}</Field>
            </div>
            <Field label="Max output tokens" error={errs.maxOut}>{(p) => <Input {...p} inputMode="numeric" value={f.maxOut} onChange={set("maxOut")} className="font-mono" />}</Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Reasoning when off" hint="Empty omits the parameter.">{(p) => <Input {...p} value={f.rOff} onChange={set("rOff")} maxLength={20} className="font-mono" />}</Field>
              <Field label="Reasoning when on" hint="Empty = no reasoning control.">{(p) => <Input {...p} value={f.rOn} onChange={set("rOn")} maxLength={20} className="font-mono" />}</Field>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="primary" loading={save.pending} disabled={!valid}>
                Save changes
              </Button>
              <Feedback error={save.error} done={save.done} />
            </div>
          </form>

          <section aria-labelledby="test-h" className="space-y-3 border-t border-line pt-5">
            <h3 id="test-h" className="text-sm font-semibold">
              Test this model
            </h3>
            <p className="text-[13px] text-fg-3">
              {mode === "live"
                ? "Live mode: sends one tiny real request. It costs a fraction of a cent, charged to your own credits."
                : "Demo mode: the request is answered by the built-in demo provider and costs nothing real."}{" "}
              Providers should report token usage; if they do not, the cost is estimated.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                loading={test.pending}
                onClick={async () => {
                  setOut(null);
                  const r = await test.run(() => testModel(m.id), "Test complete");
                  if (r.ok) setOut(r.data);
                }}
              >
                Run test
              </Button>
              <Feedback error={test.error} />
            </div>
            {out ? (
              <dl className="border-t border-line text-sm" aria-live="polite">
                {(
                  [
                    ["Result", out.ok ? <StatusText key="r" tone="success">OK{out.demo ? " (demo provider)" : ""}</StatusText> : <StatusText key="r" tone="danger">Failed</StatusText>],
                    ["Latency", `${out.latencyMs} ms`],
                    ["Tokens in / out", `${out.inputTokens} / ${out.outputTokens}`],
                    ["Cost", `$${(out.cost / 1e6).toFixed(6)}`],
                    ["Usage reported by provider", out.usageReported ? "yes" : "no (estimated)"],
                  ] as [string, React.ReactNode][]
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-line py-1.5">
                    <dt className="text-fg-2">{k}</dt>
                    <dd className="font-mono text-[13px]">{v}</dd>
                  </div>
                ))}
                <div className="py-2">
                  <dt className="text-fg-2">Reply</dt>
                  <dd className="mt-1 bg-surface-2 p-2 font-mono text-[13px] break-words whitespace-pre-wrap">{out.reply || "(empty)"}</dd>
                </div>
                {out.error ? <p className="text-[13px] text-danger">{out.error}</p> : null}
              </dl>
            ) : null}
          </section>
        </div>
      </aside>
    </>
  );
}
