import { cn } from "@/lib/cn";

/** 1200px content width, 16/24/32 gutters. */
export function Container({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-[1264px] px-4 sm:px-6 lg:px-8", className)} {...props} />;
}

/**
 * A section on the 12-column grid: content in columns 1–8, notes in the margin
 * (columns 10–12). Below 1024px the notes collapse inline under the content.
 */
export function Section({
  id,
  title,
  titleId,
  children,
  notes,
  after,
  className,
}: {
  id?: string;
  title: React.ReactNode;
  titleId: string;
  children: React.ReactNode;
  notes?: React.ReactNode;
  /** Full-width content rendered below the grid row (e.g. the credit rule). */
  after?: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={titleId} className={cn("scroll-mt-14 border-t border-line", className)}>
      <Container className="py-16 lg:py-24">
        <div className="grid grid-cols-12 gap-x-6">
          <h2 id={titleId} className="type-h2 col-span-12 lg:col-span-8">
            {title}
          </h2>
          <div className="col-span-12 mt-6 lg:col-span-8 lg:mt-8">{children}</div>
          {notes ? (
            <aside className="col-span-12 mt-6 lg:col-span-3 lg:col-start-10 lg:row-span-2 lg:row-start-1 lg:mt-1.5">{notes}</aside>
          ) : null}
        </div>
        {after}
      </Container>
    </section>
  );
}

/** Margin annotations. Mono, tertiary, hairline on the left. */
export function Notes({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn("space-y-3 border-l border-line-strong pl-4 font-mono text-[13px] leading-[1.5] text-fg-3", className)}>
      {items.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
}
