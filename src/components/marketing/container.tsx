import { cn } from "@/lib/cn";

/** 1200px content width, 16/24/32 gutters. */
export function Container({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-[1264px] px-4 sm:px-6 lg:px-8", className)} {...props} />;
}

/** Quiet mono coordinate, e.g. "01 / Allowance". Decorative, so hidden from assistive tech. */
export function Coordinate({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p aria-hidden className={cn("font-mono text-[12px] leading-none text-fg-3", className)}>
      {children}
    </p>
  );
}

/**
 * A section on the 12-column grid. `margin` (default): content in columns 1-8, notes in
 * the margin (columns 10-12), collapsing inline under the content below 1024px.
 * `split`: a sticky title in columns 1-4 and the content in columns 5-12.
 * `coordinate` is the section's survey-sheet index, shown in the margin.
 */
export function Section({
  id,
  title,
  titleId,
  children,
  notes,
  after,
  coordinate,
  layout = "margin",
  className,
}: {
  id?: string;
  title: React.ReactNode;
  titleId: string;
  children: React.ReactNode;
  notes?: React.ReactNode;
  /** Full-width content rendered below the grid row (e.g. the credit rule). */
  after?: React.ReactNode;
  coordinate?: string;
  layout?: "margin" | "split";
  className?: string;
}) {
  const split = layout === "split";
  return (
    <section id={id} aria-labelledby={titleId} className={cn("scroll-mt-14 border-t border-line", className)}>
      <Container className="py-12 lg:py-16">
        <div className="grid grid-cols-12 gap-x-6">
          {split ? (
            <div className="col-span-12 lg:col-span-4">
              <div className="lg:sticky lg:top-24">
                {coordinate ? <Coordinate className="mb-3">{coordinate}</Coordinate> : null}
                <h2 id={titleId} className="type-h2">
                  {title}
                </h2>
                {notes ? <div className="mt-6">{notes}</div> : null}
              </div>
            </div>
          ) : (
            <div className="col-span-12 lg:col-span-8">
              {coordinate ? <Coordinate className="mb-3 lg:hidden">{coordinate}</Coordinate> : null}
              <h2 id={titleId} className="type-h2">
                {title}
              </h2>
            </div>
          )}
          <div className={cn("col-span-12 mt-6", split ? "lg:col-span-8 lg:mt-1.5" : "lg:col-span-8 lg:mt-8")}>{children}</div>
          {!split && (notes || coordinate) ? (
            <aside className="col-span-12 mt-6 lg:col-span-3 lg:col-start-10 lg:row-span-2 lg:row-start-1 lg:mt-2">
              {coordinate ? <Coordinate className="mb-5 hidden lg:block">{coordinate}</Coordinate> : null}
              {notes}
            </aside>
          ) : null}
        </div>
        {after}
      </Container>
    </section>
  );
}

/** Margin annotations: sans, tertiary, hairline on the left. Figures inside stay as written. */
export function Notes({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn("space-y-3 border-l border-line-strong pl-4 text-[13px] leading-[1.5] text-fg-3", className)}>
      {items.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
}
