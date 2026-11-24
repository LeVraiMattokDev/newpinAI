"use client";

import { ArrowClockwise } from "@phosphor-icons/react";
import Link from "next/link";
import { memo, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { StatusText } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { formatMicros } from "@/lib/money";
import { copyText } from "./clipboard";
import { describeError } from "./errors";
import { fmtDuration, fmtInt } from "./format";
import { Caret, Markdown } from "./markdown";
import { Thinking } from "./thinking";
import type { Msg } from "./types";

type TurnProps = {
  n: number;
  user: Msg;
  assistant: Msg | null;
  modelName: string;
  isLast: boolean;
  busy: boolean;
  canRetry: boolean;
  onEdit: (userId: string, content: string) => void;
  onRegenerate: () => void;
  onRetry: () => void;
};

const dash = "–";
const hoverOnly =
  "[@media(hover:hover)]:opacity-0 group-hover/turn:opacity-100 group-focus-within/turn:opacity-100 focus-visible:opacity-100";

function metaValues(a: Msg | null) {
  const done = !!a && a.status !== "streaming" && a.inputTokens != null;
  return {
    inTok: done ? fmtInt(a!.inputTokens!) : dash,
    outTok: done ? fmtInt(a!.outputTokens ?? 0) : dash,
    cost: done && a!.cost != null ? formatMicros(a!.cost, { precise: true }) : dash,
    est: done && a!.costEstimated,
    time: done && a!.durationMs != null ? fmtDuration(a!.durationMs) : dash,
  };
}

/** A 12px text button. 40px tall hit area on coarse pointers without changing the visual size. */
function TextAction({ label, onClick, children, className, disabled }: { label?: string; onClick: () => void; children: React.ReactNode; className?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      disabled={disabled}
      className={cn(
        "relative inline-flex h-6 items-center px-2 text-xs font-medium text-fg-2 transition-colors hover:text-fg disabled:opacity-45",
        "after:absolute after:-inset-x-0.5 after:-inset-y-1 after:content-[''] [@media(pointer:coarse)]:after:-inset-y-2",
        className,
      )}
    >
      {children}
    </button>
  );
}

const Val = ({ children }: { children: React.ReactNode }) => <span className="font-mono">{children}</span>;

function TurnImpl({ n, user, assistant, modelName, isLast, busy, canRetry, onEdit, onRegenerate, onRetry }: TurnProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(user.content);
  const [copied, setCopied] = useState<"user" | "answer" | null>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const streaming = assistant?.status === "streaming";
  const num = String(n).padStart(2, "0");
  const m = metaValues(assistant);
  const err = assistant?.status === "error" ? describeError(assistant.errorCode, assistant.errorMessage, assistant.errorDetails) : null;
  const hasAnswer = !!assistant?.content;
  const showActions = !!assistant && !streaming;
  const stopped = assistant?.status === "stopped";
  const showRetry = isLast && !busy && canRetry && stopped && !hasAnswer;
  const notCharged = !!err && !(assistant?.cost && assistant.cost > 0);
  const visible = isLast ? "" : hoverOnly;

  useEffect(() => {
    if (editing) {
      const el = editRef.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editing]);

  async function copyAnswer() {
    if (assistant && (await copyText(assistant.content))) {
      setCopied("answer");
      setTimeout(() => setCopied(null), 1600);
    }
  }

  function save() {
    const text = draft.trim();
    if (!text) return;
    setEditing(false);
    onEdit(user.id, text);
  }

  const demo = assistant?.isDemo;
  const metaFields: { k: string; v: React.ReactNode }[] = [
    { k: "model", v: modelName },
    { k: "in", v: `${m.inTok}${m.inTok === dash ? "" : " tok"}` },
    { k: "out", v: `${m.outTok}${m.outTok === dash ? "" : " tok"}` },
    {
      k: "cost",
      v: (
        <>
          {m.cost}
          {m.est ? <span className="ml-1 font-sans text-fg-3">est.</span> : null}
        </>
      ),
    },
    { k: "time", v: m.time },
  ];

  return (
    <article aria-label={`Turn ${n}`} className="group/turn border-t border-line pt-5 pb-9 first:border-t-0 first:pt-4 xl:grid xl:grid-cols-[minmax(0,72ch)_13rem] xl:gap-x-12">
      <div className="min-w-0">
        {/* prompt */}
        {editing ? (
          <div>
            <Textarea
              ref={editRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label="Edit your message"
              rows={Math.min(10, Math.max(3, draft.split("\n").length + 1))}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  setEditing(false);
                  setDraft(user.content);
                } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  save();
                }
              }}
              className="text-base leading-relaxed font-semibold"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button variant="primary" size="sm" onClick={save} disabled={!draft.trim()}>
                Save &amp; resend
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditing(false);
                  setDraft(user.content);
                }}
              >
                Cancel
              </Button>
              <p className="basis-full text-xs text-fg-3 sm:basis-auto">Resending removes every reply after this message and generates a new answer.</p>
            </div>
          </div>
        ) : (
          <div>
            <h2 className="inline text-base leading-[1.55] font-semibold break-words whitespace-pre-wrap">{user.content}</h2>
            {!busy && !user.pending ? (
              <TextAction
                label="Edit message"
                className={cn("ml-1 align-baseline", visible)}
                onClick={() => {
                  setDraft(user.content);
                  setEditing(true);
                }}
              >
                Edit
              </TextAction>
            ) : null}
          </div>
        )}

        {/* answer */}
        {assistant ? (
          <div className="mt-4" aria-busy={streaming || undefined}>
            {assistant.reasoning ? <Thinking text={assistant.reasoning} active={streaming} hasAnswer={hasAnswer} ms={assistant.thinkingMs} /> : null}
            {hasAnswer ? (
              <Markdown content={assistant.content} streaming={streaming} />
            ) : streaming && !assistant.reasoning ? (
              <p className="text-[16px] leading-[1.65]">
                <span className="sr-only">Generating…</span>
                <Caret />
              </p>
            ) : null}

            {stopped ? (
              <p className="mt-3 text-sm text-fg-3">{hasAnswer ? "Stopped. The reply above is partial." : "Stopped before any text was generated."}</p>
            ) : null}

            {err ? (
              <div role="alert" className="mt-4 border-l-2 border-danger pl-4">
                <p className="text-sm font-semibold text-danger">{err.title}</p>
                <p className="mt-0.5 text-sm text-fg-2">{err.body}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {err.link ? (
                    <Link href={err.link.href} className="inline-flex h-7 items-center text-[13px] font-medium text-accent underline">
                      {err.link.label}
                    </Link>
                  ) : null}
                  {err.retry && canRetry ? (
                    <Button size="sm" onClick={onRetry} disabled={busy} icon={<ArrowClockwise size={14} />}>
                      Retry
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {showActions ? (
              <div className={cn("-ml-2 mt-1 flex flex-wrap items-center gap-1", visible)}>
                {hasAnswer ? (
                  <TextAction label="Copy answer as Markdown" onClick={copyAnswer}>
                    <span aria-live="polite">{copied === "answer" ? "Copied" : "Copy"}</span>
                  </TextAction>
                ) : null}
                {showRetry ? (
                  <TextAction onClick={onRetry}>Retry</TextAction>
                ) : isLast && !busy && !err ? (
                  <TextAction label="Regenerate answer" onClick={onRegenerate}>
                    Regenerate
                  </TextAction>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* inline meta line (below xl) */}
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-3 xl:hidden" aria-label="Turn details">
          <span>
            Turn <Val>{num}</Val>
          </span>
          {assistant && notCharged ? (
            <span>Not charged</span>
          ) : assistant ? (
            <>
              <Val>{modelName}</Val>
              <span>
                <Val>{m.inTok}</Val> in
              </span>
              <span>
                <Val>{m.outTok}</Val> out
              </span>
              <span>
                <Val>{m.cost}</Val>
                {m.est ? " est." : ""}
              </span>
              <span>
                <Val>{m.time}</Val>
              </span>
            </>
          ) : null}
          {demo ? <StatusText tone="warn" className="text-xs">Demo</StatusText> : null}
        </p>
      </div>

      {/* margin column (xl+) */}
      <aside aria-label={`Turn ${n} details`} className="sticky top-4 hidden self-start pt-0.5 text-xs text-fg-3 xl:block">
        <p className="mb-2 text-fg-2">
          Turn <Val>{num}</Val>
        </p>
        {assistant && notCharged ? (
          <p>Not charged</p>
        ) : assistant ? (
          <dl className="space-y-1">
            {metaFields.map((f) => (
              <div key={f.k} className="flex justify-between gap-3">
                <dt>{f.k}</dt>
                <dd className="min-w-0 truncate text-right font-mono text-fg-2" title={typeof f.v === "string" ? f.v : undefined}>
                  {f.v}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {demo ? (
          <p className="mt-2">
            <StatusText tone="warn" className="text-xs">Demo</StatusText>
          </p>
        ) : null}
        {stopped ? <p className="mt-2">Stopped</p> : null}
      </aside>
    </article>
  );
}

export const Turn = memo(TurnImpl);
