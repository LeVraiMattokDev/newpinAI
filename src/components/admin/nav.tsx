"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const items = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/provider", label: "Provider" },
  { href: "/admin/models", label: "Models" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/audit", label: "Audit log" },
];

/** Left rail on md+, horizontally scrollable tab row below. */
export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="border-b border-line md:sticky md:top-14 md:w-44 md:shrink-0 md:self-start md:border-b-0 md:py-6 md:pr-4">
      <ul className="-mb-px flex overflow-x-auto px-4 md:mb-0 md:flex-col md:overflow-visible md:px-0">
        {items.map((i) => {
          const active = i.exact ? path === i.href : path.startsWith(i.href);
          return (
            <li key={i.href} className="shrink-0">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center border-b-2 px-3 text-sm whitespace-nowrap no-underline md:h-8 md:border-b-0 md:border-l-2 md:px-3",
                  active ? "border-fg font-medium text-fg" : "border-transparent text-fg-2 hover:text-fg",
                )}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
