import { StatusText } from "@/components/ui/misc";
import { Container } from "./container";

export type LegalCopy = {
  title: string;
  intro: string;
  sections: { h: string; p: string[] }[];
};

export function LegalPage({
  copy,
  draft,
  updated,
  onThisPage,
}: {
  copy: LegalCopy;
  draft: string;
  updated: string;
  onThisPage: string;
}) {
  const ids = copy.sections.map((_, i) => `section-${i + 1}`);
  return (
    <Container className="py-10 lg:py-16">
      <div className="grid grid-cols-12 gap-x-6">
        <article className="col-span-12 lg:col-span-8">
          <h1 className="type-h1">{copy.title}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusText tone="warn">{draft}</StatusText>
            <span className="font-mono text-[13px] whitespace-nowrap text-fg-3">{updated}</span>
          </p>
          <p className="mt-8 max-w-[68ch] text-fg-2">{copy.intro}</p>
          {copy.sections.map((s, i) => (
            <section key={s.h} id={ids[i]} aria-labelledby={`${ids[i]}-h`} className="mt-10 scroll-mt-20 border-t border-line pt-6">
              <h2 id={`${ids[i]}-h`} className="type-h3">
                {s.h}
              </h2>
              <div className="mt-3 max-w-[68ch] space-y-3 text-fg-2">
                {s.p.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
            </section>
          ))}
        </article>
        <aside className="hidden lg:col-span-3 lg:col-start-10 lg:row-start-1 lg:mt-2 lg:block">
          <nav aria-label={onThisPage} className="sticky top-24">
            <p className="text-[13px] font-medium text-fg-2">{onThisPage}</p>
            <ol className="mt-3 space-y-1 border-l border-line-strong">
              {copy.sections.map((s, i) => (
                <li key={s.h}>
                  <a
                    href={`#${ids[i]}`}
                    className="-ml-px flex min-h-8 items-center border-l border-transparent pl-4 text-[13px] text-fg-3 transition-colors duration-[90ms] hover:border-fg hover:text-fg"
                  >
                    <span className="mr-2 font-mono text-[12px]">{String(i + 1).padStart(2, "0")}</span>
                    {s.h}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>
      </div>
    </Container>
  );
}
