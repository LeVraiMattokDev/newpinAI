import { cn } from "@/lib/cn";
import { usd } from "./kit";

/**
 * Provider budget as a 1px rule with direct labels (no legend): solid = used,
 * hatched = reserved by in-flight requests, tick = reserve kept back from subscribers.
 */
export function BudgetBar({
  budget,
  used,
  reserved,
  reserve,
  attention,
  className,
}: {
  budget: number;
  used: number;
  reserved: number;
  reserve: number;
  attention?: boolean;
  className?: string;
}) {
  const total = Math.max(1, budget);
  const pct = (n: number) => Math.min(100, Math.max(0, (n / total) * 100));
  const remaining = Math.max(0, budget - used - reserved);
  return (
    <div className={cn("w-full", className)}>
      <svg
        role="img"
        aria-label={`${usd(used)} used, ${usd(reserved)} reserved, ${usd(remaining)} remaining of ${usd(budget)}; ${usd(reserve)} held as reserve`}
        className="h-6 w-full overflow-visible"
        preserveAspectRatio="none"
      >
        <line x1="0" x2="100%" y1="12" y2="12" stroke="var(--line-strong)" strokeWidth="1" />
        <rect x="0" y="10" width={`${pct(used)}%`} height="4" fill={attention ? "var(--accent)" : "var(--fg)"} />
        <rect x={`${pct(used)}%`} y="10" width={`${pct(reserved)}%`} height="4" fill="var(--fg-3)" opacity="0.6" />
        <line x1="0" x2="0" y1="4" y2="20" stroke="var(--line-strong)" />
        <line x1="100%" x2="100%" y1="4" y2="20" stroke="var(--line-strong)" />
        {reserve > 0 ? <line x1={`${100 - pct(reserve)}%`} x2={`${100 - pct(reserve)}%`} y1="3" y2="21" stroke="var(--fg-2)" strokeDasharray="2 2" /> : null}
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[11px] text-fg-3">
        <span>$0 · used {usd(used)}</span>
        <span>reserve {usd(reserve)} · {usd(budget)}</span>
      </div>
    </div>
  );
}
