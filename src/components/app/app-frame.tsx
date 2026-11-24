"use client";

import { List, X } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { AccountMenu, type MenuUser } from "./account-menu";

export type NavEntry = { href: string; label: string; exact?: boolean } | "separator";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function isActive(path: string, href: string, exact?: boolean) {
  if (exact) return path === href;
  return path === href || path.startsWith(`${href}/`);
}

/** The left rail: identical geometry to the chat sidebar (logo at a 16px inset, dense text rows, account at the bottom). */
function Rail({ nav, navLabel, heading, user, onNavigate }: { nav: NavEntry[]; navLabel: string; heading?: string; user: MenuUser; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <div className="flex h-full w-full min-w-0 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between px-4">
        <Link href="/chat" aria-label="PinAI, back to chat" className="inline-flex rounded-[2px]" onClick={onNavigate}>
          <Logo />
        </Link>
        {onNavigate ? (
          <button type="button" onClick={onNavigate} aria-label="Close menu" title="Close" className="-mr-2 grid size-10 place-items-center text-fg-3 hover:text-fg">
            <X size={18} />
          </button>
        ) : null}
      </div>
      <nav aria-label={navLabel} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-2 pb-3">
        {heading ? <p className="px-4 pb-1 text-xs font-medium text-fg-3">{heading}</p> : null}
        <ul>
          {nav.map((n, i) =>
            n === "separator" ? (
              <li key={`sep-${i}`} aria-hidden className="my-2 border-t border-line" />
            ) : (
              <li key={n.href}>
                <Link
                  href={n.href}
                  onClick={onNavigate}
                  aria-current={isActive(path, n.href, n.exact) ? "page" : undefined}
                  className={cn(
                    "flex min-h-10 items-center border-l-2 py-1.5 pr-3 pl-[14px] text-sm no-underline lg:min-h-8",
                    isActive(path, n.href, n.exact) ? "border-accent bg-surface-2 font-medium text-fg" : "border-transparent text-fg-2 hover:bg-surface-2 hover:text-fg",
                  )}
                >
                  {n.label}
                </Link>
              </li>
            ),
          )}
        </ul>
      </nav>
      <div className="shrink-0 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3">
          <AccountMenu user={user} side="top" align="start" />
          <span className="min-w-0 flex-1 truncate text-[13px] text-fg-2">{user.name}</span>
        </div>
      </div>
    </div>
  );
}

/** Left drawer for < lg: 240ms slide, flat scrim, focus trap, Esc closes, focus returns to the opener. */
function Drawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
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
    const main = document.getElementById("main");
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
          <motion.div aria-hidden className="fixed inset-0 z-40 bg-[var(--scrim)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: d }} onClick={onClose} />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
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

/**
 * The one app frame for account and admin: a 260px rail on >= 1024px (the same geometry as the chat
 * sidebar) that becomes a top bar with a drawer below. Content uses the 16/24/32 gutters.
 */
export function AppFrame({
  user,
  nav,
  navLabel,
  heading,
  maxWidth = "max-w-[1120px]",
  children,
}: {
  user: MenuUser;
  nav: NavEntry[];
  navLabel: string;
  heading?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <div className="flex min-h-dvh bg-bg text-fg">
      <a href="#main" className="sr-only z-[60] rounded-[2px] bg-accent px-3 py-2 text-sm font-medium text-accent-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <aside aria-label={navLabel} className="sticky top-0 hidden h-dvh w-[260px] shrink-0 border-r border-line lg:flex">
        <Rail nav={nav} navLabel={navLabel} heading={heading} user={user} />
      </aside>
      <Drawer open={open} onClose={close}>
        <Rail nav={nav} navLabel={`${navLabel} menu`} heading={heading} user={user} onNavigate={close} />
      </Drawer>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-1 border-b border-line bg-bg px-2 pt-[env(safe-area-inset-top)] sm:px-4 lg:hidden">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" title="Menu" className="grid size-10 shrink-0 place-items-center text-fg-2 hover:text-fg">
            <List size={20} />
          </button>
          <Link href="/chat" aria-label="PinAI, back to chat" className="inline-flex rounded-[2px] px-1">
            <Logo />
          </Link>
        </header>
        <main id="main" tabIndex={-1} className={cn("w-full min-w-0 flex-1 px-4 py-8 outline-none sm:px-6 lg:px-8 lg:py-10", maxWidth)}>
          {children}
        </main>
      </div>
    </div>
  );
}
