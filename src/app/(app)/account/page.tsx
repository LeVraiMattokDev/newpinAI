import type { Metadata } from "next";
import Link from "next/link";
import { PasswordForm } from "@/components/account/password-form";
import { PreferencesForm } from "@/components/account/preferences-form";
import { ProfileForm } from "@/components/account/profile-form";
import { PageHeading, Section } from "@/components/account/section";
import { ThemeChoice } from "@/components/account/theme-choice";
import { authLink } from "@/components/auth/auth-shell";
import { getModelCatalog } from "@/server/chat/models";
import { requireUserPage } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUserPage("/account");
  const catalog = await getModelCatalog(user).catch(() => ({ models: [] }));
  return (
    <>
      <PageHeading title="Account" lead="Your profile, password and how the chat behaves for you." />
      <Section title="Profile" description="How your name appears in the account menu.">
        <ProfileForm name={user.name} email={user.email} />
      </Section>
      <Section title="Password" description="Choose at least 10 characters. Changing it signs you out on your other devices.">
        <PasswordForm />
      </Section>
      <Section title="Preferences" description="Applied to your chats on every device.">
        <PreferencesForm initial={user.preferences} models={catalog.models.map((m) => ({ slug: m.slug, displayName: m.displayName }))} />
      </Section>
      <Section title="Appearance" description="Follow your device, or pick one.">
        <ThemeChoice />
      </Section>
      <Section title="Plan and usage" description="What you have and what you have used.">
        <ul className="space-y-2 text-sm">
          <li>
            <Link href="/account/plan" className={authLink}>
              Your plan
            </Link>
            <span className="text-fg-3"> · status, price and what is included</span>
          </li>
          <li>
            <Link href="/account/usage" className={authLink}>
              Usage
            </Link>
            <span className="text-fg-3"> · weekly credit and spend by model</span>
          </li>
        </ul>
      </Section>
    </>
  );
}
