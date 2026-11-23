import Link from "next/link";
import { AccountMenu } from "@/components/app/account-menu";
import { AccountNav } from "@/components/account/account-nav";
import { Logo } from "@/components/brand/logo";
import { getSessionUser } from "@/server/auth/session";

/**
 * Account area chrome. Pages call requireUserPage with their own path, so the
 * layout only renders the bar when a session exists.
 */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) return children;
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-[2px] bg-accent px-3 py-2 text-sm font-medium text-accent-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-bg">
        <div className="mx-auto flex h-14 w-full max-w-[1264px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 sm:gap-8">
            <Link href="/chat" aria-label="PinAI, back to chat" className="inline-flex rounded-[2px]">
              <Logo />
            </Link>
            <AccountNav />
          </div>
          <AccountMenu user={{ name: user.name, email: user.email, role: user.role }} />
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[1264px] flex-1 px-4 py-10 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
        {children}
      </main>
    </div>
  );
}
