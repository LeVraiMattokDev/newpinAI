import { PageHeader } from "@/components/admin/kit";
import { SettingsForm } from "@/components/admin/settings-form";
import { getSettingsSnapshot } from "@/server/admin/service";
import { requireAdminPage } from "@/server/auth/guards";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireAdminPage();
  const s = await getSettingsSnapshot();
  return (
    <>
      <PageHeader title="Settings" note="Runtime settings. Changes apply immediately and are recorded in the audit log. The provider mode lives on the Provider page." />
      <SettingsForm allowanceUsd={s.plan.weeklyAllowance / 1e6} signupsEnabled={s.signupsEnabled} allowOvercommit={s.allowOvercommit} priceCents={s.plan.monthlyPriceCents} />
    </>
  );
}
