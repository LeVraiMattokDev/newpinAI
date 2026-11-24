import { cn } from "@/lib/cn";

/** Format an ISO timestamp as "24 Nov 2026 14:05 UTC" (stable on server and client). */
export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return (
    d
      .toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" })
      .replace(",", "") + " UTC"
  );
}
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

export const usd = (micros: number) => `$${(micros / 1e6).toFixed(2)}`;

export function PageHeader({ title, note, actions }: { title: string; note?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-6">
      <div className="min-w-0">
        <h1 className="type-h2">{title}</h1>
        {note ? <p className="mt-1.5 max-w-[68ch] text-sm text-fg-2 [text-wrap:balance]">{note}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Section({
  title,
  note,
  actions,
  children,
  className,
  id,
}: {
  title: string;
  note?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className={cn("border-t border-line py-6", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="min-w-0">
          <h2 id={id ? `${id}-h` : undefined} className="type-h3">
            {title}
          </h2>
          {note ? <p className="mt-0.5 max-w-[68ch] text-[13px] text-fg-3">{note}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Horizontal-scroll container with sticky header row; scrolls inside itself on narrow screens. */
export function TableWrap({ children, className, label, maxH = "max-h-[70vh]" }: { children: React.ReactNode; className?: string; label: string; maxH?: string }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className={cn("overflow-auto border-y border-line", maxH, className)}>
      <table className="w-full min-w-max border-separate border-spacing-0 text-sm">{children}</table>
    </div>
  );
}

const cell = "h-8 border-b border-line px-3 align-middle whitespace-nowrap first:pl-1 last:pr-1";
export function Th({ children, right, className }: { children?: React.ReactNode; right?: boolean; className?: string }) {
  return (
    <th scope="col" className={cn(cell, "sticky top-0 z-[1] bg-bg text-xs font-medium text-fg-3", right ? "text-right" : "text-left", className)}>
      {children}
    </th>
  );
}
export function Td({ children, right, mono, className, colSpan }: { children?: React.ReactNode; right?: boolean; mono?: boolean; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={cn(cell, "text-fg", right && "text-right", mono && "font-mono text-[13px]", className)}>
      {children}
    </td>
  );
}

/** Key/value ledger row. `accent` marks the single value needing attention. */
export function Row({ label, children, note, accent, danger, className }: { label: React.ReactNode; children: React.ReactNode; note?: React.ReactNode; accent?: boolean; danger?: boolean; className?: string }) {
  return (
    <div className={cn("flex min-h-8 items-baseline justify-between gap-4 border-b border-line py-1.5", className)}>
      <dt className="text-sm text-fg-2">{label}</dt>
      <dd className="min-w-0 text-right">
        <span className={cn("font-mono text-[13px] break-words [&_span]:font-sans", accent ? "text-accent" : danger ? "text-danger" : "text-fg")}>{children}</span>
        {note ? <span className="block text-xs text-fg-3">{note}</span> : null}
      </dd>
    </div>
  );
}

export function Notice({ tone = "neutral", children, className }: { tone?: "neutral" | "warn" | "danger"; children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "border-l-2 py-1 pl-3 text-sm",
        tone === "neutral" && "border-line-strong text-fg-2",
        tone === "warn" && "border-warn text-fg",
        tone === "danger" && "border-danger text-fg",
        className,
      )}
    >
      {children}
    </div>
  );
}
