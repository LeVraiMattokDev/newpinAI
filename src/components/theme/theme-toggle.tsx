"use client";

import { Desktop, Moon, Sun } from "@phosphor-icons/react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

const options = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Desktop },
] as const;

const subscribe = () => () => {};

/** Switch theme with a short cross-fade (View Transitions) where supported. */
export function setThemeWithTransition(setTheme: (t: string) => void, value: string) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!reduce && doc.startViewTransition) doc.startViewTransition(() => setTheme(value));
  else setTheme(value);
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <div role="radiogroup" aria-label="Theme" className={cn("inline-flex items-center gap-0.5", className)}>
      {options.map(({ value, label, Icon }) => {
        const active = mounted && theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setThemeWithTransition(setTheme, value)}
            className={cn(
              "grid size-8 place-items-center rounded-[2px] text-fg-3 transition-colors duration-[90ms] hover:text-fg",
              active && "bg-surface-2 text-fg ring-1 ring-inset ring-line-strong",
            )}
          >
            <Icon size={16} />
          </button>
        );
      })}
    </div>
  );
}
