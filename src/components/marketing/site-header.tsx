import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonClasses } from "@/components/ui/button";
import type { Dictionary } from "@/i18n";
import { Container } from "./container";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";

type Copy = Dictionary["marketing"];

export function SiteHeader({ signedIn, copy, common }: { signedIn: boolean; copy: Copy; common: Dictionary["common"] }) {
  const links = [
    { href: "/#models", label: copy.nav.models },
    { href: "/pricing", label: copy.nav.pricing },
    { href: "/#faq", label: copy.nav.faq },
  ];
  const linkClass =
    "inline-flex h-full items-center px-3 text-sm font-medium text-fg-2 transition-colors duration-[90ms] hover:text-fg";
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <Container className="flex h-14 items-center justify-between gap-6">
        <div className="flex h-full items-center gap-6 lg:gap-8">
          <Link href="/" aria-label="PinAI" className="inline-flex rounded-[2px]">
            <Logo />
          </Link>
          <nav aria-label={copy.nav.primary} className="hidden h-full items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink key={l.href} href={l.href} className={linkClass}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          {signedIn ? (
            <Link href="/chat" className={buttonClasses("primary", "md")}>
              {common.openApp}
            </Link>
          ) : (
            <>
              <Link href="/sign-in" className={linkClass}>
                {common.signIn}
              </Link>
              <Link href="/sign-up" className={buttonClasses("primary", "md")}>
                {common.signUp}
              </Link>
            </>
          )}
        </div>
        <MobileMenu
          links={links}
          signedIn={signedIn}
          labels={{ open: copy.nav.menuOpen, close: copy.nav.menuClose, menu: copy.nav.mobileLabel, ...common }}
        />
      </Container>
    </header>
  );
}
