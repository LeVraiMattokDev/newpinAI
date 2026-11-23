import type { Metadata } from "next";
import { Container, Notes, Section } from "@/components/marketing/container";
import { PrimaryCta } from "@/components/marketing/cta";
import { FaqList } from "@/components/marketing/faq-list";
import { Receipt } from "@/components/marketing/receipt";
import { isSignedIn } from "@/components/marketing/signed-in";
import { MODELS } from "@/components/marketing/data";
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

  return (
    <>
      <Container className="pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-12 gap-x-6">
          <header className="col-span-12 lg:col-span-8">
            <p className="font-mono text-[13px] text-fg-3">{p.kicker}</p>
            <h1 className="type-display mt-3">{p.title}</h1>
            <p className="mt-6 max-w-[44ch] text-[17px] leading-[1.55] text-fg-2">{p.lead}</p>
          </header>
          <aside className="col-span-12 mt-6 lg:col-span-3 lg:col-start-10 lg:row-start-1 lg:mt-3">
            <Notes items={m.pricing.notes} />
          </aside>
          <div className="col-span-12 mt-10 lg:col-span-8">
            <Receipt copy={m} />
            <div className="mt-8">
              <PrimaryCta signedIn={signedIn} labels={m.cta} />
            </div>
          </div>
        </div>
      </Container>

      <Section titleId="math-title" title={p.mathTitle} notes={<Notes items={p.mathNotes} />}>
        <p className="mb-8 max-w-[68ch] text-fg-2">{p.mathBody}</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-left">
            <caption className="sr-only">{t.caption}</caption>
            <thead>
              <tr className="border-y border-line-strong text-sm text-fg-3">
                <th scope="col" className="py-3 pr-4 font-medium">{t.model}</th>
                <th scope="col" className="py-3 pr-4 font-medium">{t.price}</th>
                <th scope="col" className="py-3 pr-4 font-medium">{t.covers}</th>
                <th scope="col" className="py-3 font-medium">{t.fourWeeks}</th>
              </tr>
            </thead>
            <tbody className="font-mono text-[13px]">
              {[
                { ...MODELS.glm, covers: m.models.glm.covers, four: t.glm4 },
                { ...MODELS.deepseek, covers: m.models.deepseek.covers, four: t.deepseek4 },
              ].map((r) => (
                <tr key={r.id} className="border-b border-line">
                  <th scope="row" className="py-3 pr-4 font-sans text-[15px] font-semibold">{r.name}</th>
                  <td className="py-3 pr-4">{formatMicros(r.outPrice)} / 1M</td>
                  <td className="py-3 pr-4">{r.covers}</td>
                  <td className="py-3">{r.four}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section titleId="included-title" title={p.includedTitle}>
        <ul className="max-w-[68ch] divide-y divide-line border-y border-line">
          {p.included.map((t) => (
            <li key={t} className="py-3 text-fg-2">{t}</li>
          ))}
        </ul>
      </Section>

      <Section titleId="not-title" title={p.notTitle}>
        <ul className="max-w-[68ch] divide-y divide-line border-y border-line">
          {p.notIncluded.map((t) => (
            <li key={t} className="py-3 text-fg-2">{t}</li>
          ))}
        </ul>
      </Section>

      <Section titleId="activation-title" title={p.activationTitle}>
        <p className="max-w-[68ch] text-fg-2">{p.activation}</p>
      </Section>

      <Section titleId="billing-title" title={p.billingTitle}>
        <FaqList items={p.billingFaq} />
      </Section>
    </>
  );
}
