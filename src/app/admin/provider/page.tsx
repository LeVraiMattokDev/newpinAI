import { PageHeader, Section, TableWrap, Td, Th, fmtDateTime } from "@/components/admin/kit";
import { AccountPanel, ConnectForm, HowToGetKey, ModeSwitch, ProviderProvider } from "@/components/admin/provider-forms";
import { StatusText } from "@/components/ui/misc";
import { getSettingsSnapshot, listProviderAccounts, listProviderEvents } from "@/server/admin/service";
import { requireAdminPage } from "@/server/auth/guards";

export const metadata = { title: "Provider" };

export default async function ProviderPage() {
  await requireAdminPage();
  const [accounts, events, settings] = await Promise.all([listProviderAccounts(), listProviderEvents(50), getSettingsSnapshot()]);
  const account = accounts[0] ?? null;
  const allowanceUsd = settings.plan.weeklyAllowance / 1e6;
  return (
    <ProviderProvider>
      <PageHeader title="Provider" note="The upstream account that pays for model usage. Mistral exposes no API for remaining quota, so budget and period are set here and tracked in PinAI’s own ledger." />

      <Section title="Mode" className="pt-0 border-t-0" note={settings.mode === "demo" ? "Demo: replies come from the built-in demo provider, not real models." : "Live: replies come from real models and consume real credits."}>
        <ModeSwitch mode={settings.mode} hasAccount={Boolean(account)} />
      </Section>

      {account ? (
        <Section title="Mistral account">
          <AccountPanel a={account} planAllowanceUsd={allowanceUsd} mode={settings.mode} />
        </Section>
      ) : (
        <>
          <Section title="Connect Mistral" note="No provider account is connected.">
            <ConnectForm planAllowanceUsd={allowanceUsd} />
          </Section>
          <Section title="How to get a key">
            <HowToGetKey />
          </Section>
        </>
      )}
      {account ? (
        <Section title="How to get a key" note="For replacing the key.">
          <HowToGetKey />
        </Section>
      ) : null}

      <Section title="Recent provider events" id="events">
        <TableWrap label="Recent provider events" maxH="max-h-[60vh]">
          <thead>
            <tr>
              <Th>Time</Th>
              <Th>Level</Th>
              <Th>Code</Th>
              <Th right>HTTP</Th>
              <Th>Model</Th>
              <Th>Message</Th>
            </tr>
          </thead>
          <tbody>
            {events.length === 0 ? (
              <tr>
                <Td colSpan={6} className="text-fg-3">
                  No events yet.
                </Td>
              </tr>
            ) : (
              events.map((e) => (
                <tr key={e.id}>
                  <Td mono>{fmtDateTime(e.createdAt)}</Td>
                  <Td>
                    <StatusText tone={e.level === "error" ? "danger" : "neutral"}>{e.level}</StatusText>
                  </Td>
                  <Td mono>{e.code}</Td>
                  <Td right mono>{e.httpStatus ?? "—"}</Td>
                  <Td mono>{e.modelSlug ?? "—"}</Td>
                  <Td className="max-w-[60ch] truncate text-fg-2" >{e.message}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Section>
    </ProviderProvider>
  );
}
