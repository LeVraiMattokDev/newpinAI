"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

/** Header link that marks the current route: text goes to `fg` and a 2px accent rule sits on the header edge. */
export function NavLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const current = !href.includes("#") && pathname === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "relative",
        current && "text-fg after:absolute after:inset-x-3 after:-bottom-[10px] after:h-0.5 after:bg-accent",
        className,
      )}
    >
      {children}
    </Link>
  );
}
