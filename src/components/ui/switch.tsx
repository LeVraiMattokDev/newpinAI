"use client";

import { Check } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";

/** Square-cornered toggle. The knob slides 160ms; the on state is a filled ink track with a check mark and the knob at the right (never the accent). */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-[2px] border transition-colors duration-[160ms]",
        // Larger invisible hit area on touch screens; the visual size stays the same.
        "after:absolute after:top-1/2 after:left-1/2 after:h-10 after:w-12 after:-translate-1/2 after:content-['']",
        checked && !disabled ? "border-fg bg-fg" : "border-line-strong bg-surface-2",
        "disabled:opacity-45",
        className,
      )}
    >
      {checked && !disabled ? <Check aria-hidden size={10} weight="bold" className="absolute top-1/2 left-[4px] -translate-y-1/2 text-bg" /> : null}
      <span
        className={cn(
          "absolute top-[2px] size-3.5 rounded-[1px] transition-[left,background-color] duration-[160ms] ease-[var(--ease-out)]",
          checked && !disabled ? "left-[18px] bg-bg" : "left-[2px] bg-fg-3",
        )}
      />
    </button>
  );
}

/** Two-to-four option segmented control (text segments, hairline frame). */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  size = "md",
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; disabled?: boolean }[];
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-[2px] border border-line-strong p-0.5", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-[1px] font-medium whitespace-nowrap transition-colors duration-[90ms] disabled:opacity-45",
              size === "sm" ? "h-6 px-2 text-xs [@media(pointer:coarse)]:h-9" : "h-7 px-2.5 text-[13px] [@media(pointer:coarse)]:h-9",
              active ? "bg-fg text-bg" : "text-fg-2 hover:text-fg",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
