import { cn } from "@/lib/cn";

/** A settings section: title and explanation in the margin column, controls beside it. Capped at ~880px. */
export function Section({ title, description, children, className, id }: { title: string; description?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  const hid = `${id ?? title.toLowerCase().replace(/\W+/g, "-")}-h`;
  return (
    <section aria-labelledby={hid} className={cn("grid max-w-[880px] gap-x-12 gap-y-4 border-t border-line py-8 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)]", className)}>
      <div>
        <h2 id={hid} className="type-h3">
          {title}
        </h2>
        {description ? <p className="mt-1.5 max-w-[40ch] text-sm text-fg-2 [text-wrap:balance]">{description}</p> : null}
      </div>
      <div className="min-w-0 max-w-[560px]">{children}</div>
    </section>
  );
}

export function PageHeading({ title, lead, children }: { title: string; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 lg:mb-10">
      <div className="min-w-0">
        <h1 className="type-h2">{title}</h1>
        {lead ? <p className="mt-2 max-w-[60ch] text-[15px] text-fg-2 [text-wrap:balance]">{lead}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** Hairline-separated key/value list (valid dl/dt/dd). Values are sans; pass `mono` for what the machine counted. */
export function Facts({ children, className }: { children: React.ReactNode; className?: string }) {
  return <dl className={cn("border-b border-line", className)}>{children}</dl>;
}

export function Fact({ label, children, note, mono, className }: { label: React.ReactNode; children: React.ReactNode; note?: React.ReactNode; mono?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 border-t border-line py-3", className)}>
      <dt className="text-sm text-fg-2">{label}</dt>
      <dd className="min-w-0 text-right">
        <span className={cn("text-sm text-fg", mono && "font-mono")}>{children}</span>
        {note ? <span className="block text-xs text-fg-3">{note}</span> : null}
      </dd>
    </div>
  );
}
