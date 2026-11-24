import type { Metadata } from "next";
import { AppFrame, type NavEntry } from "@/components/app/app-frame";
import { requireAdminPage } from "@/server/auth/guards";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · PinAI" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const nav: NavEntry[] = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/provider", label: "Provider" },
  { href: "/admin/models", label: "Models" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/audit", label: "Audit log" },
  "separator",
  { href: "/chat", label: "Back to chat" },
  { href: "/account", label: "Account settings", exact: true },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  return (
    <AppFrame user={{ name: user.name, email: user.email, role: user.role }} nav={nav} navLabel="Admin" heading="Admin" maxWidth="max-w-[1400px]">
      {children}
    </AppFrame>
  );
}
