"use client";

import { List, X } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/button";

type Labels = { open: string; close: string; menu: string; signIn: string; signUp: string; openApp: string };

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function MobileMenu({
  links,
  signedIn,
  labels,
}: {
  links: { href: string; label: string }[];
  signedIn: boolean;
  labels: Labels;
}) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  // Scroll lock, Esc, focus trap, and close when the desktop layout takes over.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    sheetRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab") return;
      const inSheet = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      const items = buttonRef.current ? [buttonRef.current, ...inSheet] : inSheet;
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!items.includes(active as HTMLElement)) {
        e.preventDefault();
        first.focus();
      }
    };
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [open, close]);

  const dur = reduce ? 0 : 0.2;
  const itemClass = "flex h-14 items-center border-b border-line text-lg font-medium text-fg";

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-label={open ? labels.close : labels.open}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => (open ? close() : setOpen(true))}
        className="grid size-10 place-items-center rounded-[2px] text-fg transition-colors duration-[90ms] hover:bg-surface-2"
      >
        {open ? <X size={20} /> : <List size={20} />}
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            key="sheet"
            id="mobile-menu"
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label={labels.menu}
            className="fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto bg-bg"
            initial={{ opacity: 0, y: reduce ? 0 : -8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: dur, ease: [0.2, 0, 0, 1] } }}
            exit={{ opacity: 0, y: reduce ? 0 : -8, transition: { duration: reduce ? 0 : 0.16, ease: [0.4, 0, 1, 1] } }}
          >
            <nav aria-label={labels.menu} className="mx-auto max-w-[1264px] px-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
              <ul>
                {links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={itemClass} onClick={() => setOpen(false)}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-col gap-3">
                {signedIn ? (
                  <Link href="/chat" className={buttonClasses("primary", "lg", "w-full")} onClick={() => setOpen(false)}>
                    {labels.openApp}
                  </Link>
                ) : (
                  <>
                    <Link href="/sign-up" className={buttonClasses("primary", "lg", "w-full")} onClick={() => setOpen(false)}>
                      {labels.signUp}
                    </Link>
                    <Link href="/sign-in" className={buttonClasses("secondary", "lg", "w-full")} onClick={() => setOpen(false)}>
                      {labels.signIn}
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
