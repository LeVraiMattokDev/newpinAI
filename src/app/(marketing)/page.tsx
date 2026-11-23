import type { Metadata } from "next";
import Link from "next/link";
import { Container, Notes, Section } from "@/components/marketing/container";
import { PrimaryCta } from "@/components/marketing/cta";
import { ALLOWANCE } from "@/components/marketing/data";
import { DrawIn } from "@/components/marketing/draw-in";
import { FaqList } from "@/components/marketing/faq-list";
import { HeroDemo } from "@/components/marketing/hero-demo";
import { ModelTable } from "@/components/marketing/model-table";
import { Receipt } from "@/components/marketing/receipt";
import { isSignedIn } from "@/components/marketing/signed-in";
import { CreditRule } from "@/components/ui/credit-rule";
import { StatusText } from "@/components/ui/misc";
import { getDictionary, getLocale } from "@/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { marketing: m } = getDictionary(await getLocale());
  return {
    title: { absolute: m.meta.homeTitle },
    description: m.meta.homeDescription,
    alternates: { canonical: "/" },
  };
}

export default async function LandingPage() {
  const dict = getDictionary(await getLocale());
  const m = dict.marketing;
  const signedIn = await isSignedIn();

  return (
    <>
      <section aria-labelledby="hero-title">
        <Container className="pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-12 gap-x-6 gap-y-12">
            <div className="col-span-12 lg:col-span-5">
              <h1 id="hero-title" className="type-display text-balance">
                {m.hero.title}
              </h1>
              <p className="mt-6 max-w-[40ch] text-[17px] leading-[1.55] text-fg-2">{m.hero.lead}</p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <PrimaryCta signedIn={signedIn} labels={m.cta} />
                <Link href="/pricing" className="text-[15px] font-medium text-accent underline">
                  {m.hero.seePricing}
                </Link>
              </div>
              {signedIn ? null : <p className="mt-6 max-w-[40ch] font-mono text-[13px] leading-[1.5] text-fg-3">{m.hero.earlyAccess}</p>}
            </div>
            <div className="col-span-12 min-w-0 lg:col-span-7">
              <HeroDemo copy={m.demo} />
            </div>
          </div>
        </Container>
      </section>

      <Section
        titleId="week-title"
        title={m.week.title}
        notes={<Notes items={m.week.notes} />}
        after={
          <div className="mt-12">
            <DrawIn>
              <CreditRule allowance={ALLOWANCE} remaining={ALLOWANCE} label={m.week.ruleLabel} />
            </DrawIn>
          </div>
        }
      >
        <div className="max-w-[68ch] space-y-4 text-fg-2">
          {m.week.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </Section>

      <Section id={m.models.id} titleId="models-title" title={m.models.title} notes={<Notes items={m.models.notes} />}>
        <p className="mb-8 max-w-[68ch] text-fg-2">{m.models.body}</p>
        <ModelTable copy={m} />
      </Section>

      <Section id={m.pricing.id} titleId="pricing-title" title={m.pricing.title} notes={<Notes items={m.pricing.notes} />}>
        <p className="mb-8 max-w-[68ch] text-fg-2">{m.pricing.body}</p>
        <Receipt copy={m} />
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <PrimaryCta signedIn={signedIn} labels={m.cta} />
          <Link href="/pricing" className="text-[15px] font-medium text-accent underline">
            {m.pricing.seeFull}
          </Link>
        </div>
      </Section>

      <Section titleId="harness-title" title={m.harnesses.title} notes={<Notes items={[m.harnesses.note]} />}>
        <StatusText tone="warn" className="mb-4">
          {m.harnesses.status}
        </StatusText>
        <div className="max-w-[68ch] space-y-4 text-fg-2">
          {m.harnesses.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </Section>

      <Section id={m.faq.id} titleId="faq-title" title={m.faq.title}>
        <FaqList items={m.faq.items} />
      </Section>
    </>
  );
}
