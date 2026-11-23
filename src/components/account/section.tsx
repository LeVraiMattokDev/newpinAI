import { cn } from "@/lib/cn";

/** A settings section: title and explanation in the margin column, controls beside it. */
export function Section({ title, description, children, className, id }: { title: string; description?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  const hid = `${id ?? title.toLowerCase().replace(/\W+/g, "-")}-h`;
  return (
    <section aria-labelledby={hid} className={cn("grid gap-x-12 gap-y-5 border-t border-line py-8 lg:grid-cols-[minmax(0,280px)_minmax(0,560px)]", className)}>
      <div>
        <h2 id={hid} className="type-h3">
          {title}
        </h2>
        {description ? <p className="mt-1.5 max-w-[40ch] text-sm text-fg-2">{description}</p> : null}
      </div>
      <div>{children}</div>
    </section>
  );
}

export function PageHeading({ title, lead, children }: { title: string; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 lg:mb-10">
      <div>
        <h1 className="type-h1">{title}</h1>
        {lead ? <p className="mt-2 max-w-[60ch] text-[15px] text-fg-2">{lead}</p> : null}
      </div>
      {children}
    </div>
  );
}
