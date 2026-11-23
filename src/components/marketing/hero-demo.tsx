"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useId, useState } from "react";
import { CreditRule } from "@/components/ui/credit-rule";
import { cn } from "@/lib/cn";
import { ALLOWANCE, DEMO_TURN, MODELS, demoCost, nf, usd4, type DemoModelId } from "./data";
import { DrawIn } from "./draw-in";

export type DemoCopy = {
  caption: string;
  modelSwitch: string;
  prompt: string;
  turn: string;
  tokens: string;
  cost: string;
  model: string;
  inLabel: string;
  outLabel: string;
  pending: string;
  ruleLabel: string;
  remaining: string;
  ofAllowance: string;
  costNote: string;
  answers: Record<DemoModelId, string>;
};

const WORD_MS = 38;

/** Streams `text` word by word behind a solid accent square, once. */
function Stream({ text, onDone, reduce }: { text: string; onDone: () => void; reduce: boolean }) {
  const tokens = text.split(/(\s+)/); // words and whitespace runs, kept in order
  const wordIdx = tokens.map((t, i) => (/\S/.test(t) ? i : -1)).filter((i) => i >= 0);
  const [count, setCount] = useState(0); // number of words shown
  const total = wordIdx.length;
  const finished = reduce || count >= total;

  useEffect(() => {
    if (reduce) {
      onDone();
      return;
    }
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      setCount(n);
      if (n >= total) {
        window.clearInterval(id);
        onDone();
      }
    }, WORD_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, total]);

  const lastShown = finished ? tokens.length : (wordIdx[count - 1] ?? -1) + 1;
  const visible = tokens.slice(0, lastShown).join("");

  return (
    <div className="grid">
      {/* The full text reserves the height so the pane never reflows while streaming. */}
      <p aria-hidden className="invisible col-start-1 row-start-1 whitespace-pre-line">
        {text}
      </p>
      <p className="col-start-1 row-start-1 whitespace-pre-line">
        {visible}
        {finished ? null : <span aria-hidden className="ml-0.5 inline-block size-[0.55em] bg-accent align-baseline" />}
      </p>
    </div>
  );
}

export function HeroDemo({ copy }: { copy: DemoCopy }) {
  const reduce = useReducedMotion() ?? false;
  const [model, setModel] = useState<DemoModelId>("glm");
  const [done, setDone] = useState(false);
  const groupId = useId();

  const cost = demoCost(model);
  const remaining = done ? ALLOWANCE - cost : ALLOWANCE;
  const turn = DEMO_TURN[model];

  const pick = (id: DemoModelId) => {
    if (id === model) return;
    setDone(false);
    setModel(id);
  };

  const margin = [
    [copy.turn, "1"],
    [copy.model, MODELS[model].name],
    [copy.tokens, done ? `${nf(turn.tokensIn)} ${copy.inLabel}\n${nf(turn.tokensOut)} ${copy.outLabel}` : copy.pending],
    [copy.cost, done ? usd4(cost) : copy.pending],
  ] as const;

  return (
    <div>
      <div className="border border-line bg-surface">
        <div role="radiogroup" aria-label={copy.modelSwitch} className="flex border-b border-line">
          {(Object.keys(MODELS) as DemoModelId[]).map((id) => {
            const active = id === model;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                id={`${groupId}-${id}`}
                onClick={() => pick(id)}
                className={cn(
                  "-mb-px h-10 flex-1 border-b-2 px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-[90ms] sm:flex-none sm:px-5",
                  active ? "border-accent text-fg" : "border-transparent text-fg-3 hover:text-fg",
                )}
              >
                {MODELS[id].name}
              </button>
            );
          })}
        </div>

        <div className="grid gap-x-6 px-4 pt-5 pb-5 sm:grid-cols-[minmax(0,1fr)_172px] sm:px-6 sm:pb-6" role="group" aria-label={copy.caption}>
          <div className="min-w-0">
            <p className="border-t border-line-strong pt-3 text-[15px] leading-[1.5] font-semibold">{copy.prompt}</p>
            <div className="mt-4 text-[15px] leading-[1.6] text-fg" aria-live="off">
              <Stream key={model} text={copy.answers[model]} reduce={reduce} onDone={() => setDone(true)} />
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-1.5 border-t border-line pt-3 font-mono text-[12px] leading-[1.5] sm:mt-0 sm:block sm:space-y-2.5 sm:border-t-0 sm:pt-[13px]">
            {margin.map(([k, v]) => (
              <div key={k} className="contents sm:block">
                <dt className="text-fg-3">{k}</dt>
                <dd className={cn("whitespace-pre-line text-fg-2 sm:mt-0.5", k === copy.cost && done && "text-fg")}>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <p className="mt-2 text-xs text-fg-3">{copy.caption}</p>

      <div className="mt-8">
        <DrawIn>
          <CreditRule allowance={ALLOWANCE} remaining={remaining} label={copy.ruleLabel} />
        </DrawIn>
        <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 font-mono text-[13px] text-fg-3" aria-live="polite">
          <span>
            {copy.remaining} <span className="text-fg">{usd4(remaining)}</span> {copy.ofAllowance}
          </span>
          <span>{done ? `− ${usd4(cost)}` : " "}</span>
        </p>
        <p className="mt-1 max-w-[56ch] text-xs text-fg-3">{copy.costNote}</p>
      </div>
    </div>
  );
}
