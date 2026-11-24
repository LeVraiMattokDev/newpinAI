import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { Dictionary } from "@/i18n";
import { Container } from "./container";

export function SiteFooter({ copy }: { copy: Dictionary["marketing"] }) {
  const f = copy.footer;
  const linkClass = "inline-flex min-h-8 items-center text-sm text-fg-2 transition-colors duration-[90ms] hover:text-fg";
  return (
    <footer className="border-t border-line">
      <Container className="py-10 lg:py-16">
        <div className="grid grid-cols-12 gap-x-6 gap-y-6 lg:gap-y-10">
          <div className="col-span-12 lg:col-span-5">
            <Logo />
            <p className="mt-3 max-w-[32ch] text-sm text-fg-2">{f.tagline}</p>
          </div>
          <nav aria-label={f.product} className="col-span-6 lg:col-span-2 lg:col-start-7">
            <h2 className="type-small text-fg-3">{f.product}</h2>
            <ul className="mt-3">
              <li><Link className={linkClass} href="/#models">{f.links.models}</Link></li>
              <li><Link className={linkClass} href="/pricing">{f.links.pricing}</Link></li>
              <li><Link className={linkClass} href="/#faq">{f.links.faq}</Link></li>
            </ul>
          </nav>
          <nav aria-label={f.legal} className="col-span-6 lg:col-span-2">
            <h2 className="type-small text-fg-3">{f.legal}</h2>
            <ul className="mt-3">
              <li><Link className={linkClass} href="/terms">{f.links.terms}</Link></li>
              <li><Link className={linkClass} href="/privacy">{f.links.privacy}</Link></li>
            </ul>
          </nav>
          <div className="col-span-12 lg:col-span-2">
            <h2 className="type-small text-fg-3">{f.theme}</h2>
            <ThemeToggle className="mt-3 -ml-2" />
          </div>
        </div>
        <p className="mt-8 border-t border-line pt-6 lg:mt-12 font-mono text-[13px] text-fg-3">{f.copyright}</p>
      </Container>
    </footer>
  );
}
