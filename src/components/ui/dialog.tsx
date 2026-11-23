"use client";

import { X } from "@phosphor-icons/react";
import { useEffect, useId, useRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Modal dialog on the native <dialog> element (focus trap, Esc and inert background
 * for free). Square, hairline-bordered, flat scrim. Animates opacity + 4px.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby={titleId}
      className={cn(
        "m-auto w-[calc(100%-32px)] max-w-md border border-line bg-surface p-0 text-fg backdrop:bg-[var(--scrim)]",
        "opacity-0 transition-[opacity,translate] duration-[160ms] ease-[var(--ease-out)] open:translate-y-0 open:opacity-100 starting:open:translate-y-1 starting:open:opacity-0",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          {description ? <div className="mt-1 text-sm text-fg-2">{description}</div> : null}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-m-1 grid size-8 place-items-center text-fg-3 hover:text-fg">
          <X size={16} />
        </button>
      </div>
      {children ? <div className="px-5 py-4">{children}</div> : null}
      {footer ? <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div> : null}
    </dialog>
  );
}
