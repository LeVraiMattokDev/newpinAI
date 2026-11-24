import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/marketing/container";
import { isSignedIn } from "@/components/marketing/signed-in";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { buttonClasses } from "@/components/ui/button";
import { getDictionary, getLocale } from "@/i18n";

export const metadata: Metadata = { title: "Page not found" };

export default async function NotFound() {
  const dict = getDictionary(await getLocale());
  const m = dict.marketing;
  const signedIn = await isSignedIn();
  const n = m.notFound;
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader signedIn={signedIn} copy={m} common={dict.common} />
      <main id="main" className="flex-1">
        <Container className="py-16 lg:py-24">
          <div className="grid grid-cols-12 gap-x-6">
            <div className="col-span-12 lg:col-span-8">
              <h1 className="type-h1">{n.title}</h1>
              <p className="mt-4 max-w-[48ch] text-base text-fg-2">{n.body}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/" className={buttonClasses("primary", "lg")}>
                  {n.home}
                </Link>
                <Link href={signedIn ? "/chat" : "/pricing"} className={buttonClasses("secondary", "lg")}>
                  {signedIn ? n.chat : n.pricing}
                </Link>
              </div>
            </div>
            <aside className="col-span-12 mt-10 lg:col-span-3 lg:col-start-10 lg:row-start-1 lg:mt-2">
              <p className="border-l border-line-strong pl-4 font-mono text-[13px] leading-[1.5] text-fg-3">
                {n.code}
                <br />
                {n.note}
              </p>
            </aside>
          </div>
        </Container>
      </main>
      <SiteFooter copy={m} />
    </div>
  );
}
