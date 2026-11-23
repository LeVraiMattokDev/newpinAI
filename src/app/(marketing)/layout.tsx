import { isSignedIn } from "@/components/marketing/signed-in";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { getDictionary, getLocale } from "@/i18n";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const dict = getDictionary(await getLocale());
  const signedIn = await isSignedIn();
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-[2px] bg-accent px-3 py-2 text-sm font-medium text-accent-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <SiteHeader signedIn={signedIn} copy={dict.marketing} common={dict.common} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter copy={dict.marketing} />
    </div>
  );
}
