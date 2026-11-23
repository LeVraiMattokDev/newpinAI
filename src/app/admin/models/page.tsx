import { PageHeader } from "@/components/admin/kit";
import { ModelsTable } from "@/components/admin/models-table";
import { getSettingsSnapshot, listModelsWithStats } from "@/server/admin/service";
import { requireAdminPage } from "@/server/auth/guards";

export const metadata = { title: "Models" };

export default async function ModelsPage() {
  await requireAdminPage();
  const [models, settings] = await Promise.all([listModelsWithStats(), getSettingsSnapshot()]);
  return (
    <>
      <PageHeader title="Models" note="The catalog users can choose from. Prices are in dollars per million tokens and drive the credit ledger. Availability reflects the last connection test of the enabled provider account." />
      <ModelsTable models={models} mode={settings.mode} />
    </>
  );
}
