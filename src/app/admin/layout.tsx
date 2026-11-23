import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { AccountMenu } from "@/components/app/account-menu";
import { AdminNav } from "@/components/admin/nav";
import { Logo } from "@/components/brand/logo";
import { requireAdminPage } from "@/server/auth/guards";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · PinAI" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line bg-bg px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/admin" aria-label="PinAI admin home" className="no-underline">
            <Logo className="text-[20px]" />
          </Link>
          <span className="border-l border-line-strong pl-3 font-mono text-xs tracking-wide text-fg-2 uppercase">Admin</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/chat" className="inline-flex items-center gap-1.5 text-sm text-fg-2 no-underline hover:text-fg">
            <ArrowLeft size={14} aria-hidden />
            <span>Back to chat</span>
          </Link>
          <AccountMenu user={{ name: user.name, email: user.email, role: user.role }} />
        </div>
      </header>
      <div className="mx-auto flex max-w-[1400px] flex-col md:flex-row md:px-4">
        <AdminNav />
        <main id="main" className="min-w-0 flex-1 px-4 py-6 md:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
