"use client";

import { CaretRight } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { fmtDuration } from "./format";
import { Caret } from "./markdown";

/** Collapsible reasoning: open while it streams, collapses once the answer starts. */
export function Thinking({ text, active, hasAnswer, ms }: { text: string; active: boolean; hasAnswer: boolean; ms?: number | null }) {
  const [open, setOpen] = useState(active && !hasAnswer);
  const touched = useRef(false);
  const id = useId();

  useEffect(() => {
    if (!touched.current) setOpen(active && !hasAnswer);
  }, [active, hasAnswer]);

  const thinking = active && !hasAnswer;
  return (
    <div className="mb-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          touched.current = true;
          setOpen((o) => !o);
        }}
        className="-ml-1 inline-flex h-8 items-center gap-1.5 px-1 text-sm text-fg-2 hover:text-fg"
      >
        <CaretRight size={12} weight="bold" className={cn("transition-transform duration-[160ms]", open && "rotate-90")} />
        <span>{thinking ? "Thinking…" : "Thinking"}</span>
        {ms != null && !thinking ? <span className="font-mono text-xs text-fg-3">{fmtDuration(ms)}</span> : null}
      </button>
      {open ? (
        <div id={id} className="mt-1 max-h-72 overflow-y-auto border-l border-line-strong pl-4 text-sm leading-relaxed whitespace-pre-wrap text-fg-2">
          {text}
          {thinking ? <Caret /> : null}
        </div>
      ) : null}
    </div>
  );
}
