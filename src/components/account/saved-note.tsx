import { Check } from "@phosphor-icons/react";

/** Polite live region; announces "Saved" without moving focus. */
export function SavedNote({ show, text = "Saved" }: { show: boolean; text?: string }) {
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-success">
      {show ? (
        <>
          <Check size={14} aria-hidden />
          {text}
        </>
      ) : null}
    </span>
  );
}
