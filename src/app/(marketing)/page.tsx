import type { Metadata } from "next";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Container, Notes, Section } from "@/components/marketing/container";
import { PrimaryCta } from "@/components/marketing/cta";
import { FaqList } from "@/components/marketing/faq-list";
import { HeroDemo } from "@/components/marketing/hero-demo";
import { ModelTable } from "@/components/marketing/model-table";
import { Receipt } from "@/components/marketing/receipt";
import { isSignedIn } from "@/components/marketing/signed-in";
import { WeekRule } from "@/components/marketing/week-rule";
import { buttonClasses } from "@/components/ui/button";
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
        <Container className="pt-10 pb-12 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-12 gap-x-6 gap-y-12">
            <div className="col-span-12 lg:col-span-5">
              <h1 id="hero-title">
                <span className="sr-only">{m.hero.title}</span>
                <span aria-hidden className="type-h1 block text-balance">
                  {m.hero.titleLead}
                </span>
                <span aria-hidden className="mt-1 flex items-baseline gap-3">
                  <span className="type-display">{m.hero.titlePrice}</span>
                  <span className="text-[20px] leading-none font-medium text-fg-2">{m.hero.titlePer}</span>
                </span>
              </h1>
              <p className="mt-6 max-w-[40ch] text-[17px] leading-[1.55] text-fg-2">{m.hero.lead}</p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <PrimaryCta signedIn={signedIn} labels={m.cta} />
                <Link href="/pricing" className={buttonClasses("secondary", "lg")}>
                  {m.hero.seePricing}
                </Link>
              </div>
              {signedIn ? null : <p className="mt-6 max-w-[40ch] text-[13px] leading-[1.5] text-fg-3">{m.hero.earlyAccess}</p>}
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
        coordinate={m.week.coordinate}
        notes={<Notes items={m.week.notes} />}
      >
        <div className="max-w-[68ch] space-y-4 text-fg-2">
          {m.week.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <div className="mt-8">
          <WeekRule ruleLabel={m.week.ruleLabel} copy={m.week.explorer} />
        </div>
      </Section>

      <Section id={m.models.id} titleId="models-title" title={m.models.title} coordinate={m.models.coordinate} notes={<Notes items={m.models.notes} />}>
        <p className="mb-8 max-w-[68ch] text-fg-2">{m.models.body}</p>
        <ModelTable copy={m} />
      </Section>

      <Section id={m.pricing.id} titleId="pricing-title" title={m.pricing.title} coordinate={m.pricing.coordinate} notes={<Notes items={m.pricing.notes} />}>
        <p className="mb-8 max-w-[68ch] text-fg-2">{m.pricing.body}</p>
        <Receipt copy={m} />
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <PrimaryCta signedIn={signedIn} labels={m.cta} />
          <Link
            href="/pricing"
            className="inline-flex min-h-10 items-center gap-1.5 text-[15px] font-medium text-fg transition-colors duration-[90ms] hover:text-accent"
          >
            {m.pricing.seeFull}
            <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <div className="mt-10 max-w-[68ch] border-t border-line pt-6">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h3 className="type-h3">{m.harnesses.title}</h3>
            <StatusText tone="warn">{m.harnesses.status}</StatusText>
          </div>
          <p className="mt-2 text-fg-2">{m.harnesses.body}</p>
        </div>
      </Section>

      <Section id={m.faq.id} layout="split" titleId="faq-title" title={m.faq.title} coordinate={m.faq.coordinate}>
        <FaqList items={m.faq.items} />
      </Section>
    </>
  );
}
