import { LocalTime } from "@/components/account/local-time";
import { formatMicros } from "@/lib/money";
import type { UsageSummary } from "@/server/billing/usage";
import { cn } from "@/lib/cn";

const nf = new Intl.NumberFormat("en-US");

const th = "whitespace-nowrap px-3 py-2 text-[13px] font-medium text-fg-3 first:pl-0 last:pr-0";
const td = "whitespace-nowrap px-3 py-2.5 align-baseline first:pl-0 last:pr-0";

function Scroller({ children, label }: { children: React.ReactNode; label: string }) {
  // Focusable so keyboard users can scroll the region.
  return (
    <div tabIndex={0} role="region" aria-label={label} className="overflow-x-auto rounded-[2px] focus-visible:outline-offset-0">
      {children}
    </div>
  );
}

export function ByModelTable({ rows, names }: { rows: UsageSummary["byModel"]; names: Record<string, string> }) {
  const sorted = [...rows].sort((a, b) => b.cost - a.cost);
  return (
    <Scroller label="Usage by model this week">
      <table className="w-full min-w-[520px] border-t border-line text-left text-sm">
        <caption className="sr-only">Usage by model for the current weekly period</caption>
        <thead>
          <tr>
            <th scope="col" className={th}>Model</th>
            <th scope="col" className={cn(th, "text-right")}>Requests</th>
            <th scope="col" className={cn(th, "text-right")}>Input tokens</th>
            <th scope="col" className={cn(th, "text-right")}>Output tokens</th>
            <th scope="col" className={cn(th, "text-right")}>Cost</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.modelSlug} className="border-t border-line">
              <th scope="row" className={cn(td, "font-medium")}>{names[r.modelSlug] ?? r.modelSlug}</th>
              <td className={cn(td, "text-right font-mono")}>{nf.format(r.requests)}</td>
              <td className={cn(td, "text-right font-mono")}>{nf.format(r.inputTokens ?? 0)}</td>
              <td className={cn(td, "text-right font-mono")}>{nf.format(r.outputTokens ?? 0)}</td>
              <td className={cn(td, "text-right font-mono")}>{formatMicros(r.cost ?? 0, { precise: true })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Scroller>
  );
}

const kindLabel = { chat: "Chat", title: "Title", admin_test: "Admin test" } as const;

function outcome(h: UsageSummary["history"][number]) {
  if (h.status === "reserved") return <span className="text-warn">In progress</span>;
  if (h.status === "released") return <span className="text-fg-3">Not charged</span>;
  if (h.outcome === "failed") return <span className="text-danger">Failed</span>;
  if (h.outcome === "stopped") return <span className="text-fg-2">Stopped</span>;
  return <span className="text-fg-2">Completed</span>;
}

function CostCell({ h }: { h: UsageSummary["history"][number] }) {
  if (h.status === "reserved") return <span className="text-fg-3">holds {formatMicros(h.reservedAmount, { precise: true })}</span>;
  if (h.status === "released") return <span className="text-fg-3">{formatMicros(0)}</span>;
  return (
    <>
      {formatMicros(h.cost, { precise: true })}
      {h.costSource === "demo" ? <span className="ml-1.5 text-[11px] text-fg-3">Demo</span> : null}
      {h.costSource === "estimated" ? <span className="ml-1.5 text-[11px] text-fg-3">est.</span> : null}
    </>
  );
}

export function HistoryTable({ rows, names }: { rows: UsageSummary["history"]; names: Record<string, string> }) {
  return (
    <Scroller label="Recent requests">
      <table className="w-full min-w-[720px] border-t border-line text-left text-sm">
        <caption className="sr-only">Your most recent requests</caption>
        <thead>
          <tr>
            <th scope="col" className={th}>Time</th>
            <th scope="col" className={th}>Model</th>
            <th scope="col" className={th}>Kind</th>
            <th scope="col" className={cn(th, "text-right")}>Tokens in / out</th>
            <th scope="col" className={cn(th, "text-right")}>Cost</th>
            <th scope="col" className={th}>Outcome</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((h) => (
            <tr key={h.id} className="border-t border-line">
              <td className={cn(td, "font-mono text-[13px] text-fg-2")}><LocalTime iso={h.createdAt} /></td>
              <td className={td}>{names[h.modelSlug] ?? h.modelSlug}</td>
              <td className={cn(td, "text-fg-2")}>{kindLabel[h.kind]}</td>
              <td className={cn(td, "text-right font-mono text-[13px]")}>
                {nf.format(h.inputTokens)} / {nf.format(h.outputTokens)}
              </td>
              <td className={cn(td, "text-right font-mono text-[13px]")}><CostCell h={h} /></td>
              <td className={cn(td, "text-[13px]")}>{outcome(h)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Scroller>
  );
}
