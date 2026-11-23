import { Container } from "./container";

export type LegalCopy = {
  title: string;
  intro: string;
  sections: { h: string; p: string[] }[];
};

export function LegalPage({ copy, draft, updated }: { copy: LegalCopy; draft: string; updated: string }) {
  return (
    <Container className="py-16 lg:py-24">
      <div className="grid grid-cols-12 gap-x-6">
        <article className="col-span-12 lg:col-span-8">
          <h1 className="type-h1">{copy.title}</h1>
          <p className="mt-3 font-mono text-[13px] text-fg-3">
            <span className="text-warn">{draft}</span> · {updated}
          </p>
          <p className="mt-8 max-w-[68ch] text-fg-2">{copy.intro}</p>
          {copy.sections.map((s) => (
            <section key={s.h} className="mt-10 border-t border-line pt-6">
              <h2 className="type-h3">{s.h}</h2>
              <div className="mt-3 max-w-[68ch] space-y-3 text-fg-2">
                {s.p.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
            </section>
          ))}
        </article>
      </div>
    </Container>
  );
}
