"use client";

import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { CreditRule } from "@/components/ui/credit-rule";
import { cn } from "@/lib/cn";
import { formatMicros } from "@/lib/money";
import { ALLOWANCE, MODELS, WEEK_PRESETS, nf, presetCost, usd4, type WeekPreset } from "./data";

export type WeekExplorerCopy = {
  heading: string;
  hint: string;
  groupLabel: string;
  reset: string;
  exampleTag: string;
  preset: string;
  remaining: string;
  spent: string;
  ofAllowance: string;
  startNote: string;
  assumptions: string;
  math: string;
  reasoningNote: string;
};

/** Four decimals below $1 so the per-turn arithmetic lines up; two above. */
const fx = (micros: number) => "$" + (micros / 1_000_000).toFixed(micros < 1_000_000 ? 4 : 2);
const fill = (tpl: string, v: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");

/**
 * Section-2 credit rule. Ticks and baseline are always drawn; the pin sweeps from $0 to the
 * balance once, the first time the rule scrolls into view. Example weeks move the pin to what
 * would be left, with every token assumption and the arithmetic written out.
 */
export function WeekRule({ ruleLabel, copy }: { ruleLabel: string; copy: WeekExplorerCopy }) {
  const reduce = useReducedMotion() ?? false;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const [sweep, setSweep] = useState<"idle" | "reset" | "done">("idle");
  const [selected, setSelected] = useState<string | null>(null);
  const groupId = useId();

  useEffect(() => {
    if (!inView || reduce) return;
    // Remount the rule at $0 for one frame pair, then let the pin travel to its real position.
    const a = requestAnimationFrame(() => {
      setSweep("reset");
      requestAnimationFrame(() => requestAnimationFrame(() => setSweep("done")));
    });
    return () => cancelAnimationFrame(a);
  }, [inView, reduce]);

  const preset = WEEK_PRESETS.find((p) => p.id === selected) ?? null;
  const cost = preset ? presetCost(preset) : null;
  const spent = cost?.total ?? 0;
  const remaining = ALLOWANCE - spent;

  const label = (p: WeekPreset) => fill(copy.preset, { turns: nf(p.turns), model: MODELS[p.model].name });

  return (
    <div ref={ref} className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-[15px] font-semibold">{copy.heading}</h3>
        <p className="text-[13px] text-fg-3">{copy.hint}</p>
      </div>
      <div role="radiogroup" aria-label={copy.groupLabel} className="mt-3 flex flex-wrap gap-2">
        {[null, ...WEEK_PRESETS].map((p) => {
          const id = p?.id ?? null;
          const active = id === selected;
          return (
            <button
              key={id ?? "reset"}
              type="button"
              role="radio"
              aria-checked={active}
              id={`${groupId}-${id ?? "reset"}`}
              onClick={() => setSelected(id)}
              className={cn(
                "inline-flex h-10 items-center rounded-[2px] border px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-[90ms] sm:h-9",
                active ? "border-fg bg-surface-2 text-fg" : "border-line-strong bg-surface text-fg-2 hover:bg-surface-2 hover:text-fg",
              )}
            >
              {p ? label(p) : copy.reset}
            </button>
          );
        })}
      </div>

      <div className="mt-8">
        <CreditRule
          key={sweep === "idle" ? "rest" : "swept"}
          allowance={ALLOWANCE}
          remaining={sweep === "reset" ? 0 : remaining}
          reserved={sweep === "reset" ? 0 : spent}
          label={ruleLabel}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 font-mono text-[13px] text-fg-3" aria-live="polite">
        <span>
          {copy.remaining} <span className="text-fg">{usd4(remaining)}</span> {copy.ofAllowance}
        </span>
        <span>{preset ? `${copy.spent} ${usd4(spent)}` : null}</span>
      </div>

      <div className="mt-4 max-w-[68ch] border-l border-line-strong pl-4 text-[13px] leading-[1.6] text-fg-3">
        {preset && cost ? (
          <>
            <p>
              <span className="font-medium text-fg-2">{copy.exampleTag}.</span>{" "}
              {fill(copy.assumptions, {
                turns: nf(preset.turns),
                in: nf(preset.tokensIn),
                out: nf(preset.tokensOut),
                model: MODELS[preset.model].name,
                inPrice: formatMicros(MODELS[preset.model].inPrice),
                outPrice: formatMicros(MODELS[preset.model].outPrice),
              })}
            </p>
            <p className="mt-1.5 font-mono text-[12px]">
              {fill(copy.math, {
                in: nf(preset.tokensIn),
                out: nf(preset.tokensOut),
                inPrice: formatMicros(MODELS[preset.model].inPrice),
                outPrice: formatMicros(MODELS[preset.model].outPrice),
                inCost: fx(cost.inCost),
                outCost: fx(cost.outCost),
                perTurn: fx(cost.perTurn),
                turns: nf(preset.turns),
                total: fx(cost.total),
              })}
            </p>
          </>
        ) : (
          <p>{copy.startNote}</p>
        )}
      </div>
    </div>
  );
}
