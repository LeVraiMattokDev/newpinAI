"use client";

import { formatMicros } from "@/lib/money";
import { useChatShell } from "./chat-context";
import type { Catalog, PublicModel } from "./types";

const fmtCtx = (n: number) => (n >= 900_000 ? `${Math.round(n / 100_000) / 10}M` : `${Math.round(n / 1000)}k`);

const EXAMPLES = [
  "Explain the difference between a mutex and a semaphore, with a short code example.",
  "Compare a four-day and a five-day work week in a table: cost, output, morale.",
  "Show that the sum of the first n odd numbers is n squared, step by step.",
];

export const DEMO_NOTICE =
  "Demo mode: replies are canned, not from a model. They are deducted from your weekly credit at the real price so you can see how credit works.";

/**
 * A quiet start. Top of the column: what this model is. Right margin (xl+): the model's figures, in the same
 * `dl` as a turn's margin. Bottom of the column, just above the composer: three example prompts.
 */
export function EmptyState({ catalog, model, onPick, disabled }: { catalog: Catalog | null; model: PublicModel | null; onPick: (text: string) => void; disabled: boolean }) {
  const { wallet } = useChatShell();
  const noPlan = catalog?.access === "no_subscription";
  const facts: { k: string; v: string }[] = model
    ? [
        { k: "model", v: model.displayName },
        { k: "input", v: `${formatMicros(model.inputPrice)} / 1M` },
        { k: "output", v: `${formatMicros(model.outputPrice)} / 1M` },
        { k: "context", v: fmtCtx(model.contextWindow) },
        ...(wallet && catalog && !noPlan ? [{ k: "credit left", v: formatMicros(wallet.remaining) }] : []),
      ]
    : [];

  return (
    <>
      <section aria-label="New conversation" className="flex flex-1 flex-col pt-8 sm:pt-12">
        <h2 className="sr-only">New conversation</h2>
        {model ? (
          <>
            <p className="max-w-[60ch] text-[15px] leading-relaxed text-fg-2">{model.description}</p>
            {/* below xl the margin figures sit inline */}
            <p className="mt-3 text-xs text-fg-3 xl:hidden">
              <span className="font-mono">{model.displayName}</span> · <span className="font-mono">{formatMicros(model.inputPrice)}</span> in ·{" "}
              <span className="font-mono">{formatMicros(model.outputPrice)}</span> out per 1M tokens · <span className="font-mono">{fmtCtx(model.contextWindow)}</span> context
              {wallet && !noPlan ? (
                <>
                  {" "}
                  · <span className="font-mono">{formatMicros(wallet.remaining)}</span> credit left
                </>
              ) : null}
            </p>
          </>
        ) : (
          <div aria-hidden className="h-4 w-64 bg-surface-2" />
        )}
        {catalog?.mode === "demo" ? <p className="mt-4 max-w-[60ch] border-l-2 border-warn pl-3 text-sm leading-relaxed text-fg-2">{DEMO_NOTICE}</p> : null}

        <ul className="mt-auto max-w-[72ch] border-t border-line pt-0" aria-label="Example prompts">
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

      <aside aria-label="Model details" className="hidden self-start pt-12 text-xs text-fg-3 xl:block">
        {facts.length ? (
          <dl className="space-y-1">
            {facts.map((f) => (
              <div key={f.k} className="flex justify-between gap-3">
                <dt>{f.k}</dt>
                <dd className="min-w-0 truncate text-right font-mono text-fg-2" title={f.v}>
                  {f.v}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </aside>
    </>
  );
}
