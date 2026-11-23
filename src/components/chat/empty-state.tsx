"use client";

import { StatusText } from "@/components/ui/misc";
import { formatMicros } from "@/lib/money";
import type { Catalog, PublicModel } from "./types";

const fmtCtx = (n: number) => (n >= 900_000 ? `${Math.round(n / 100_000) / 10}M` : `${Math.round(n / 1000)}k`);

const EXAMPLES = [
  "Explain the difference between a mutex and a semaphore, with a short code example.",
  "Compare a four-day and a five-day work week in a table: cost, output, morale.",
  "Show that the sum of the first n odd numbers is n squared, step by step.",
];

/** A quiet, left-aligned start: the model, its prices, three plain prompts. No greeting. */
export function EmptyState({ catalog, model, onPick, disabled }: { catalog: Catalog | null; model: PublicModel | null; onPick: (text: string) => void; disabled: boolean }) {
  return (
    <section aria-label="New conversation" className="pt-8 sm:pt-12">
      <h2 className="text-xl font-semibold tracking-[-0.01em]">{model ? model.displayName : "New conversation"}</h2>
      {model ? (
        <>
          <p className="mt-1 max-w-[60ch] text-[15px] leading-relaxed text-fg-2">{model.description}</p>
          <p className="mt-3 font-mono text-xs text-fg-3">
            <span>{formatMicros(model.inputPrice)}</span> in · <span>{formatMicros(model.outputPrice)}</span> out · per 1M tokens · {fmtCtx(model.contextWindow)} context
          </p>
        </>
      ) : (
        <div aria-hidden className="mt-3 h-4 w-64 bg-surface-2" />
      )}
      {catalog?.mode === "demo" ? (
        <p className="mt-4 max-w-[60ch] border-l-2 border-warn pl-3 text-sm leading-relaxed text-fg-2">
          <StatusText tone="warn" className="mr-2">Demo mode</StatusText>Replies come from a built-in demo provider, not from a real model, and are labelled as such. Credit use is recorded the same way.
        </p>
      ) : null}
      <ul className="mt-8 max-w-[72ch] border-t border-line" aria-label="Example prompts">
        {EXAMPLES.map((e, i) => (
          <li key={e} className="border-b border-line">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(e)}
              className="flex min-h-11 w-full items-baseline gap-4 py-2.5 text-left text-[15px] leading-snug text-fg-2 hover:text-fg disabled:pointer-events-none disabled:opacity-45"
            >
              <span className="font-mono text-xs text-fg-3">{String(i + 1).padStart(2, "0")}</span>
              <span>{e}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
