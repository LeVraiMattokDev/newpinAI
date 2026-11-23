"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";

type Ctx = { close: () => void };
const MenuCtx = createContext<Ctx | null>(null);

/**
 * Accessible dropdown menu: button toggles, arrow keys move, Esc / outside click close,
 * focus returns to the trigger. Square popover with a hairline border.
 */
export function Menu({
  trigger,
  children,
  align = "end",
  side = "bottom",
  className,
  label,
}: {
  trigger: (props: { ref: React.Ref<HTMLButtonElement>; onClick: () => void; "aria-expanded": boolean; "aria-haspopup": "menu"; "aria-controls": string }) => React.ReactNode;
  children: React.ReactNode;
  align?: "start" | "end";
  side?: "bottom" | "top";
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const items = () => Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []);
    requestAnimationFrame(() => items()[0]?.focus());
    const onKey = (e: KeyboardEvent) => {
      const list = items();
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        list[(i + 1) % list.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        list[(i - 1 + list.length) % list.length]?.focus();
      } else if (e.key === "Tab") setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!listRef.current?.contains(e.target as Node) && !triggerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, close]);

  return (
    <div className="relative inline-flex">
      {trigger({ ref: triggerRef, onClick: () => setOpen((o) => !o), "aria-expanded": open, "aria-haspopup": "menu", "aria-controls": id })}
      <AnimatePresence>
        {open ? (
          <motion.div
            ref={listRef}
            id={id}
            role="menu"
            aria-label={label}
            initial={{ opacity: 0, y: reduce ? 0 : side === "bottom" ? -4 : 4 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: [0.2, 0, 0, 1] } }}
            exit={{ opacity: 0, transition: { duration: 0.09, ease: [0.4, 0, 1, 1] } }}
            className={cn(
              "absolute z-50 min-w-52 border border-line bg-surface py-1 shadow-popover",
              side === "bottom" ? "top-full mt-1.5" : "bottom-full mb-1.5",
              align === "end" ? "right-0" : "left-0",
              className,
            )}
          >
            <MenuCtx value={{ close: () => setOpen(false) }}>{children}</MenuCtx>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function MenuItem({
  children,
  onSelect,
  href,
  icon,
  danger,
  disabled,
  hint,
}: {
  children: React.ReactNode;
  onSelect?: () => void;
  href?: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  hint?: React.ReactNode;
}) {
  const ctx = useContext(MenuCtx);
  const cls = cn(
    "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm outline-none",
    "hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none",
    danger ? "text-danger" : "text-fg",
    disabled && "pointer-events-none opacity-45",
  );
  const content = (
    <>
      {icon ? <span className="text-fg-3 [&>svg]:size-4">{icon}</span> : null}
      <span className="flex-1">{children}</span>
      {hint ? <span className="font-mono text-[11px] text-fg-3">{hint}</span> : null}
    </>
  );
  if (href) {
    return (
      <a role="menuitem" href={href} className={cls} tabIndex={-1} aria-disabled={disabled} onClick={() => ctx?.close()}>
        {content}
      </a>
    );
  }
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      aria-disabled={disabled}
      className={cls}
      onClick={() => {
        ctx?.close();
        onSelect?.();
      }}
    >
      {content}
    </button>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 h-px bg-line" />;
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-3 pt-2 pb-1 text-xs text-fg-3">{children}</div>;
}
