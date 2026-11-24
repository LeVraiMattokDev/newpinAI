"use client";

import { ArrowDown, ArrowUp, CaretDown, Check, Stop } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem } from "@/components/ui/menu";
import { SegmentedControl } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { formatMicros, tokenCost } from "@/lib/money";
import { estimateTokens, fmtInt } from "./format";
import type { Access, Catalog } from "./types";

// Centred on very wide screens so the transcript and its margin sit in the middle of the pane.
export const COLUMN = "w-full px-4 sm:px-6 lg:px-8 min-[1600px]:mx-auto min-[1600px]:max-w-[calc(72ch+13rem+3rem+4rem)]";
export const GRID = "xl:grid xl:grid-cols-[minmax(0,72ch)_13rem] xl:gap-x-12";

/** Estimates below $0.001 are noise: not shown. */
const EST_MIN_MICROS = 1000;
const REASONING_TIP = "The model reasons before answering. Uses more output tokens.";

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
  onJump,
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
  /** When set, a "Jump to latest" chip sits on the composer's top edge. */
  onJump?: () => void;
}) {
  const [value, setValue] = useState("");
  const [coarse, setCoarse] = useState(false);
  const model = catalog?.models.find((m) => m.slug === modelSlug) ?? null;
  const blocked = !!catalog && catalog.access !== "ok";
  const ready = !!catalog && !blocked && !!model;
  const tokens = estimateTokens(value);
  const estMicros = model ? tokenCost(tokens, model.inputPrice) : 0;
  const showEst = !!model && ready && tokens > 0 && estMicros >= EST_MIN_MICROS;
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
          <div className={cn("relative border border-line-strong bg-surface transition-colors duration-[90ms] focus-within:border-fg", blocked && "opacity-60")}>
            {onJump ? (
              <button
                type="button"
                onClick={onJump}
                className="absolute top-0 left-1/2 z-10 inline-flex h-6 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-[2px] border border-line-strong bg-surface px-2 text-xs whitespace-nowrap text-fg-2 after:absolute after:-inset-x-2 after:-inset-y-2 after:content-[''] hover:text-fg [@media(pointer:coarse)]:h-8"
              >
                <ArrowDown size={12} />
                Jump to latest
              </button>
            ) : null}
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
            <div className="flex items-center gap-2 px-2 pt-1 pb-2 sm:gap-3">
              {catalog && catalog.models.length > 1 ? (
                <>
                  <SegmentedControl
                    label="Model"
                    size="sm"
                    className="max-sm:hidden"
                    value={modelSlug ?? ""}
                    onChange={onModelChange}
                    options={catalog.models.map((m) => ({
                      value: m.slug,
                      label: <span title={m.displayName}>{m.displayName}</span>,
                      disabled: blocked,
                    }))}
                  />
                  <div className="min-w-0 sm:hidden [&>div]:max-w-full [&>div]:min-w-0">
                    <Menu
                      side="top"
                      align="start"
                      label="Model"
                      className="w-[min(18rem,calc(100vw-2rem))]"
                      trigger={(p) => (
                        <button
                          {...p}
                          type="button"
                          disabled={blocked}
                          aria-label={`Model: ${model?.displayName ?? "none"}. Change model`}
                          className="inline-flex h-10 max-w-full min-w-0 items-center gap-1.5 rounded-[2px] border border-line-strong px-2.5 text-[13px] font-medium text-fg disabled:opacity-45"
                        >
                          <span className="min-w-0 truncate">{model?.displayName ?? "Model"}</span>
                          <CaretDown size={12} weight="bold" className="shrink-0 text-fg-3" />
                        </button>
                      )}
                    >
                      {catalog.models.map((m) => (
                        <MenuItem key={m.slug} icon={m.slug === modelSlug ? <Check size={16} /> : <span aria-hidden className="inline-block size-4" />} onSelect={() => onModelChange(m.slug)}>
                          <span className="block">
                            {m.displayName}
                            {m.slug === modelSlug ? <span className="sr-only"> (selected)</span> : null}
                          </span>
                          <span className="block font-mono text-[11px] text-fg-3">
                            {formatMicros(m.inputPrice)} in · {formatMicros(m.outputPrice)} out / 1M
                          </span>
                        </MenuItem>
                      ))}
                    </Menu>
                  </div>
                </>
              ) : model ? (
                <span className="px-1 font-mono text-xs text-fg-2">{model.displayName}</span>
              ) : null}
              {model?.supportsReasoning ? <ReasoningToggle on={think} onChange={onThinkChange} disabled={blocked} /> : null}
              <div className="ml-auto flex shrink-0 items-center gap-3">
                {showEst && model ? (
                  <span
                    className="hidden font-mono text-xs text-fg-3 sm:inline"
                    title="Estimate for this message only (characters ÷ 3 × input price). Earlier turns in the conversation are also sent as input."
                  >
                    ≈ {fmtInt(tokens)} tok · ≈ {formatMicros(estMicros, { precise: true })}
                  </span>
                ) : null}
                {streaming ? (
                  <Button
                    variant="secondary"
                    onClick={onStop}
                    icon={<Stop size={14} weight="fill" />}
                    aria-label="Stop generating"
                    disabled={stopping}
                    className="max-sm:size-10 max-sm:px-0"
                  >
                    <span className="max-sm:sr-only">{stopping ? "Stopping" : "Stop"}</span>
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    onClick={submit}
                    disabled={!canSend}
                    icon={<ArrowUp size={16} weight="bold" />}
                    aria-label="Send message"
                    className="max-sm:size-10 max-sm:px-0"
                  >
                    <span className="max-sm:sr-only">Send</span>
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

/** Text toggle with an instant tooltip (hover and keyboard focus); the tip is also the button's description. */
function ReasoningToggle({ on, onChange, disabled }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const tipId = useId();
  return (
    <span className="group/tip relative inline-flex shrink-0">
      <button
        type="button"
        aria-pressed={on}
        aria-describedby={tipId}
        disabled={disabled}
        onClick={() => onChange(!on)}
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded-[2px] border px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-[90ms] disabled:opacity-45 [@media(pointer:coarse)]:h-10",
          on && !disabled ? "border-fg bg-fg text-bg" : "border-line-strong text-fg-2 hover:text-fg",
        )}
      >
        Reasoning
        <span className={cn("text-xs font-normal", on && !disabled ? "text-bg" : "text-fg-3")}>{on && !disabled ? "On" : "Off"}</span>
      </button>
      <span
        id={tipId}
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-0 z-20 mb-1.5 hidden w-56 border border-line bg-surface px-2.5 py-1.5 text-xs leading-snug text-fg-2 shadow-popover group-focus-within/tip:block group-hover/tip:block"
      >
        {REASONING_TIP}
      </span>
    </span>
  );
}
