"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { formatMicros } from "@/lib/money";

/**
 * The credit rule: a survey ruler from $0 to the weekly allowance with one pink
 * pin at the remaining balance. The brand's signature element — reuse it, never
 * restyle it per page.
 */
export function CreditRule({
  allowance,
  remaining,
  reserved = 0,
  variant = "full",
  className,
  label = "Credit remaining this week",
}: {
  allowance: number; // µ$
  /** Spendable balance in µ$, EXCLUDING reservations (allowance − used − reserved). */
  remaining: number;
  /** µ$ currently held by in-flight generations; drawn as a hatch just right of the pin. */
  reserved?: number;
  variant?: "full" | "compact";
  className?: string;
  label?: string;
}) {
  const reduce = useReducedMotion();
  const safeAllowance = Math.max(1, allowance);
  const pct = Math.min(100, Math.max(0, (remaining / safeAllowance) * 100));
  const reservedPct = Math.min(100 - pct, Math.max(0, (reserved / safeAllowance) * 100));
  const dollars = Math.max(1, Math.round(allowance / 1_000_000));
  const tickCount = Math.min(dollars, 40);
  const compact = variant === "compact";
  const labelEvery = tickCount >= 20 ? 5 : tickCount >= 10 ? 2 : 1;

  return (
    <div
      className={cn("relative w-full select-none", compact ? "h-5" : "h-14", className)}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={allowance / 1_000_000}
      aria-valuenow={remaining / 1_000_000}
      aria-valuetext={`${formatMicros(remaining)} of ${formatMicros(allowance)} remaining`}
    >
      {/* baseline */}
      <div className={cn("absolute inset-x-0 h-px bg-line-strong", compact ? "top-2.5" : "top-6")} />
      {/* spent portion is drawn as a lighter rule to the right of the pin */}
      <motion.div
        className={cn("absolute left-0 h-[2px] bg-fg", compact ? "top-[9px]" : "top-[23px]")}
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ duration: reduce ? 0 : 0.32, ease: [0.2, 0, 0, 1] }}
      />
      {reservedPct > 0 ? (
        <motion.div
          aria-hidden
          className={cn(
            "absolute h-[3px] bg-[repeating-linear-gradient(90deg,var(--accent)_0_2px,transparent_2px_4px)] opacity-70",
            compact ? "top-[9px]" : "top-[23px]",
          )}
          initial={false}
          animate={{ left: `${pct}%`, width: `${reservedPct}%` }}
          transition={{ duration: reduce ? 0 : 0.16 }}
        />
      ) : null}
      {/* ticks */}
      {Array.from({ length: tickCount + 1 }, (_, i) => {
        const left = (i / tickCount) * 100;
        const major = i % labelEvery === 0;
        return (
          <div key={i} className="absolute" style={{ left: `${left}%` }}>
            <div
              className={cn(
                "absolute w-px -translate-x-1/2 bg-line-strong",
                compact ? (major ? "top-1 h-3" : "top-1.5 h-2") : major ? "top-3 h-6" : "top-4 h-4",
              )}
            />
            {!compact && major ? (
              <span
                className={cn(
                  "absolute top-10 font-mono text-[11px] text-fg-3",
                  i === 0 ? "translate-x-0" : i === tickCount ? "-translate-x-full" : "-translate-x-1/2",
                )}
              >
                ${Math.round((i / tickCount) * dollars)}
              </span>
            ) : null}
          </div>
        );
      })}
      {/* the pin */}
      <motion.div
        className={cn("absolute", compact ? "top-0" : "top-0")}
        initial={false}
        animate={{ left: `${pct}%` }}
        transition={{ duration: reduce ? 0 : 0.32, ease: [0.2, 0, 0, 1] }}
      >
        <div className={cn("absolute -translate-x-1/2 rounded-full bg-accent", compact ? "top-[5px] size-[11px]" : "top-1 size-3.5")} />
        {!compact ? <div className="absolute top-4 h-5 w-[2px] -translate-x-1/2 bg-accent" /> : null}
      </motion.div>
    </div>
  );
}
