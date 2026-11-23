"use client";

import { ArrowUp, Stop } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch, SegmentedControl } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { formatMicros, tokenCost } from "@/lib/money";
import { estimateTokens, fmtInt } from "./format";
import type { Access, Catalog } from "./types";

export const COLUMN = "w-full px-4 sm:px-6 lg:px-8";
export const GRID = "xl:grid xl:grid-cols-[minmax(0,72ch)_13rem] xl:gap-x-12";

const estCost = (micros: number) => (micros < 100 ? "<$0.0001" : formatMicros(micros, { precise: true }));

const splitName = (n: string): [string, string] => {
  const m = /^(.*?)(\s+Flash)$/i.exec(n);
  return m ? [m[1]!, m[2]!] : [n, ""];
};

export function AccessBanner({ access }: { access: Access }) {
  if (access === "ok") return null;
  const copy: Record<Exclude<Access, "ok">, React.ReactNode> = {
    no_subscription: (
      <>
        <strong className="font-semibold">A plan is needed to chat.</strong> Your account has no active plan yet. PinAI is in early access: plans are activated by the PinAI
        team after you subscribe, and sending unlocks as soon as yours is active.{" "}
        <Link href="/pricing" className="font-medium text-accent underline">
          See pricing
        </Link>
      </>
    ),
    not_open: (
      <>
        <strong className="font-semibold">Live models are not open to subscribers yet.</strong> You can read your existing conversations; sending is disabled until access opens.
      </>
    ),
    not_connected: (
      <>
        <strong className="font-semibold">Models aren&apos;t connected yet.</strong> Chat will work once the PinAI team connects a model provider.
      </>
    ),
  };
  return (
    <div role="status" className="mb-3 border-l-2 border-warn pl-3 text-sm leading-relaxed text-fg-2">
      {copy[access]}
    </div>
  );
}

export function Composer({
  catalog,
  modelSlug,
  onModelChange,
  think,
  onThinkChange,
  streaming,
  stopping,
  onSend,
  onStop,
  sendOnEnter,
  inputRef,
}: {
  catalog: Catalog | null;
  modelSlug: string | null;
  onModelChange: (slug: string) => void;
  think: boolean;
  onThinkChange: (v: boolean) => void;
  streaming: boolean;
  stopping: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  sendOnEnter: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const [value, setValue] = useState("");
  const [coarse, setCoarse] = useState(false);
  const model = catalog?.models.find((m) => m.slug === modelSlug) ?? null;
  const blocked = !!catalog && catalog.access !== "ok";
  const ready = !!catalog && !blocked && !!model;
  const tokens = estimateTokens(value);
  const canSend = ready && !streaming && value.trim().length > 0;

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const set = () => setCoarse(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  // Auto-grow up to 40% of the viewport.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const max = Math.round(window.innerHeight * 0.4);
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
  }, [value, inputRef]);

  function submit() {
    if (!canSend) return;
    const text = value.trim();
    setValue("");
    onSend(text);
    inputRef.current?.focus();
  }

  const placeholder = blocked
    ? catalog.access === "no_subscription"
      ? "A plan is needed to send messages"
      : catalog.access === "not_open"
        ? "Live models are not open yet"
        : "Models aren't connected yet"
    : "Message PinAI";

  return (
    <div className={cn(COLUMN, "shrink-0 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]")}>
      <div className={GRID}>
        <div className="min-w-0">
          {catalog ? <AccessBanner access={catalog.access} /> : null}
          <div className={cn("border border-line-strong bg-surface transition-colors duration-[90ms] focus-within:border-accent", blocked && "opacity-60")}>
            <textarea
              ref={inputRef}
              value={value}
              rows={1}
              disabled={blocked}
              onChange={(e) => setValue(e.target.value)}
              placeholder={placeholder}
              aria-label="Message"
              enterKeyHint={coarse ? "enter" : "send"}
              onKeyDown={(e) => {
                if (e.key === "Escape" && streaming) {
                  e.preventDefault();
                  onStop();
                  return;
                }
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                if (sendOnEnter && !coarse) {
                  e.preventDefault();
                  submit();
                } else if (e.metaKey || e.ctrlKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              className="block max-h-[40dvh] min-h-[52px] w-full resize-none bg-transparent px-3 pt-3.5 pb-1 text-[16px] leading-[1.5] text-fg outline-none placeholder:text-fg-3 disabled:cursor-not-allowed"
            />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-2 pt-1 pb-2">
              {catalog && catalog.models.length > 1 ? (
                <SegmentedControl
                  label="Model"
                  size="sm"
                  value={modelSlug ?? ""}
                  onChange={onModelChange}
                  options={catalog.models.map((m) => {
                    const [base, suffix] = splitName(m.displayName);
                    return {
                      value: m.slug,
                      label: (
                        <span title={m.displayName}>
                          {base}
                          {suffix ? <span className="max-sm:sr-only">{suffix}</span> : null}
                        </span>
                      ),
                      disabled: blocked,
                    };
                  })}
                />
              ) : model ? (
                <span className="px-1 font-mono text-xs text-fg-2">{model.displayName}</span>
              ) : null}
              {model?.supportsReasoning ? (
                <label className="inline-flex h-7 items-center gap-2 text-[13px] text-fg-2">
                  Think
                  <Switch checked={think} onChange={onThinkChange} label="Think (show reasoning)" disabled={blocked} />
                </label>
              ) : null}
              <div className="ml-auto flex items-center gap-3">
                {model && tokens > 0 && ready ? (
                  <span
                    className="font-mono text-xs text-fg-3"
                    title="Estimate for this message only (characters ÷ 3 × input price). Earlier turns in the conversation are also sent as input."
                  >
                    ≈ {fmtInt(tokens)} tok · ≈ {estCost(tokenCost(tokens, model.inputPrice))}
                  </span>
                ) : null}
                {streaming ? (
                  <Button variant="secondary" onClick={onStop} loading={false} icon={<Stop size={14} weight="fill" />} aria-label="Stop generating" disabled={stopping}>
                    {stopping ? "Stopping" : "Stop"}
                  </Button>
                ) : (
                  <Button variant="primary" onClick={submit} disabled={!canSend} icon={<ArrowUp size={14} weight="bold" />} aria-label="Send message">
                    Send
                  </Button>
                )}
              </div>
            </div>
          </div>
          <p className="mt-1.5 hidden text-xs text-fg-3 lg:block">
            {coarse ? "" : sendOnEnter ? "Enter to send · Shift+Enter for a new line" : "Ctrl/⌘+Enter to send · Enter for a new line"} · <kbd className="font-mono">?</kbd> for shortcuts
          </p>
        </div>
      </div>
    </div>
  );
}
