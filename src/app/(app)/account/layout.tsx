import { AppFrame, type NavEntry } from "@/components/app/app-frame";
import { getSessionUser } from "@/server/auth/session";

/**
 * Account area chrome. Pages call requireUserPage with their own path, so the
 * layout only renders the frame when a session exists.
 */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) return children;
  const nav: NavEntry[] = [
    { href: "/chat", label: "Chat" },
    { href: "/account/usage", label: "Usage" },
    { href: "/account/plan", label: "Plan" },
    { href: "/account", label: "Account", exact: true },
    ...(user.role === "admin" ? [{ href: "/admin", label: "Admin" } as const] : []),
  ];
  return (
    <AppFrame user={{ name: user.name, email: user.email, role: user.role }} nav={nav} navLabel="Account">
      {children}
    </AppFrame>
  );
}
