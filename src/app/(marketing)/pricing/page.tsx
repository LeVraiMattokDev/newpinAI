import type { Metadata } from "next";
import { Container, Notes, Section } from "@/components/marketing/container";
import { PrimaryCta } from "@/components/marketing/cta";
import { FaqList } from "@/components/marketing/faq-list";
import { Receipt } from "@/components/marketing/receipt";
import { isSignedIn } from "@/components/marketing/signed-in";
import { MODELS } from "@/components/marketing/data";
import { StackedSpecs } from "@/components/marketing/stacked-specs";
import { formatMicros } from "@/lib/money";
import { getDictionary, getLocale } from "@/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { marketing: m } = getDictionary(await getLocale());
  return { title: m.meta.pricingTitle, description: m.meta.pricingDescription, alternates: { canonical: "/pricing" } };
}

export default async function PricingPage() {
  const m = getDictionary(await getLocale()).marketing;
  const p = m.pricingPage;
  const signedIn = await isSignedIn();
  const t = p.mathTable;

  const mathRows = [
    { ...MODELS.glm, covers: m.models.glm.covers, four: t.glm4 },
    { ...MODELS.deepseek, covers: m.models.deepseek.covers, four: t.deepseek4 },
  ];

  return (
    <>
      <Container className="pt-10 pb-12 lg:pt-16 lg:pb-16">
        <div className="grid grid-cols-12 gap-x-6">
          <header className="col-span-12 lg:col-span-8">
            <p className="text-[13px] text-fg-3">{p.kicker}</p>
            <h1 className="type-display mt-3">{p.title}</h1>
            <p className="mt-5 max-w-[44ch] text-[17px] leading-[1.55] text-fg-2">{p.lead}</p>
            <div className="mt-6">
              <PrimaryCta signedIn={signedIn} labels={m.cta} />
            </div>
          </header>
          <aside className="col-span-12 mt-8 lg:col-span-3 lg:col-start-10 lg:row-start-1 lg:mt-3">
            <Notes items={[...m.pricing.notes, ...(signedIn ? [] : [p.earlyNote])]} />
          </aside>
          <div className="col-span-12 mt-10 lg:col-span-8">
            <Receipt copy={m} />
          </div>
        </div>
      </Container>

      <Section titleId="math-title" title={p.mathTitle} coordinate={p.mathCoordinate} notes={<Notes items={p.mathNotes} />}>
        <p className="mb-8 max-w-[68ch] text-fg-2">{p.mathBody}</p>
        <div className="hidden sm:block">
          <table className="w-full border-collapse">
            <caption className="sr-only">{t.caption}</caption>
            <thead>
              <tr className="border-y border-line-strong text-sm text-fg-3">
                <th scope="col" className="py-3 pr-4 text-left font-medium">{t.model}</th>
                <th scope="col" className="py-3 pr-4 text-right font-medium whitespace-nowrap">{t.price}</th>
                <th scope="col" className="py-3 pr-4 text-right font-medium whitespace-nowrap">{t.covers}</th>
                <th scope="col" className="py-3 text-right font-medium whitespace-nowrap">{t.fourWeeks}</th>
              </tr>
            </thead>
            <tbody className="font-mono text-[13px]">
              {mathRows.map((r) => (
                <tr key={r.id} className="border-b border-line transition-colors duration-[90ms] hover:bg-surface-2/60">
                  <th scope="row" className="py-3 pr-4 text-left font-sans text-[15px] font-semibold whitespace-nowrap">{r.name}</th>
                  <td className="py-3 pr-4 text-right whitespace-nowrap">{formatMicros(r.outPrice)} / 1M</td>
                  <td className="py-3 pr-4 text-right whitespace-nowrap">{r.covers}</td>
                  <td className="py-3 text-right whitespace-nowrap">{r.four}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="sm:hidden">
          <StackedSpecs
            models={mathRows.map((r) => ({
              id: r.id,
              name: r.name,
              rows: [
                { label: t.price, value: `${formatMicros(r.outPrice)} / 1M`, mono: true },
                { label: t.covers, value: r.covers, mono: true },
                { label: t.fourWeeks, value: r.four, mono: true },
              ],
            }))}
          />
        </div>
      </Section>

      <Section titleId="scope-title" title={p.scopeTitle} coordinate={p.scopeCoordinate}>
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2">
          {[
            { id: "included", title: p.includedTitle, items: p.included },
            { id: "not", title: p.notTitle, items: p.notIncluded },
          ].map((g) => (
            <div key={g.id}>
              <h3 className="type-h3">{g.title}</h3>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {g.items.map((t) => (
                  <li key={t} className="py-3 text-[15px] text-fg-2">{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section layout="split" titleId="billing-title" title={p.billingTitle} coordinate={p.billingCoordinate}>
        <FaqList items={p.billingFaq} />
      </Section>
    </>
  );
}
