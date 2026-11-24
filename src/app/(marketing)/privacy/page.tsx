import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { getDictionary, getLocale } from "@/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { marketing: m } = getDictionary(await getLocale());
  return { title: m.meta.privacyTitle, description: m.meta.privacyDescription, alternates: { canonical: "/privacy" } };
}

export default async function PrivacyPage() {
  const { marketing: m } = getDictionary(await getLocale());
  return <LegalPage copy={m.legal.privacy} draft={m.legal.draft} updated={m.legal.updated} onThisPage={m.legal.onThisPage} />;
}
