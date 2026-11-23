"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const links = [
  { href: "/chat", label: "Chat", match: (p: string) => p.startsWith("/chat") },
  { href: "/account/usage", label: "Usage", match: (p: string) => p.startsWith("/account/usage") },
  { href: "/account", label: "Account", match: (p: string) => p === "/account" || p.startsWith("/account/plan") },
];

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="flex items-center">
      {links.map((l) => {
        const active = l.match(pathname);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative inline-flex h-14 items-center px-2.5 text-sm font-medium transition-colors duration-[90ms] sm:px-3",
              active ? "text-fg" : "text-fg-2 hover:text-fg",
            )}
          >
            {l.label}
            {active ? <span aria-hidden className="absolute inset-x-2.5 bottom-[-1px] h-0.5 bg-accent sm:inset-x-3" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
