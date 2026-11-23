"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Left drawer for < lg: 240ms slide, flat scrim, focus trap, Esc closes, focus returns to the opener. */
export function Drawer({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    // The drawer only exists below lg; if the viewport grows past it, close.
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && onClose();
    mq.addEventListener("change", onMq);
    if (mq.matches) {
      onClose();
      return () => mq.removeEventListener("change", onMq);
    }
    opener.current = document.activeElement;
    const panel = ref.current;
    requestAnimationFrame(() => panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus());
    const onKey = (e: KeyboardEvent) => {
      // An open menu or modal dialog owns Esc and Tab while it is up.
      if (document.querySelector('dialog[open], [role="menu"]')) return;
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "Tab" && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        } else if (!panel.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const main = document.getElementById("chat-main");
    main?.setAttribute("inert", "");
    return () => {
      mq.removeEventListener("change", onMq);
      document.removeEventListener("keydown", onKey);
      main?.removeAttribute("inert");
      const o = opener.current as HTMLElement | null;
      if (o && document.contains(o)) o.focus();
    };
  }, [open, onClose]);

  const d = reduce ? 0 : 0.24;
  return (
    <AnimatePresence>
      {open ? (
        <div className="lg:hidden">
          <motion.div
            aria-hidden
            className="fixed inset-0 z-40 bg-[var(--scrim)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: d }}
            onClick={onClose}
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className="fixed inset-y-0 left-0 z-50 flex w-[min(86vw,320px)] border-r border-line bg-bg pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: d, ease: [0.2, 0, 0, 1] }}
          >
            {children}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
