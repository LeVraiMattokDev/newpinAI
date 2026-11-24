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
        {/* Below md: one stacked entry per event so no column is cut off. */}
        <div className="md:hidden">
          {events.length === 0 ? (
            <p className="border-y border-line py-3 text-sm text-fg-3">No events yet.</p>
          ) : (
            <ul aria-label="Recent provider events" className="border-t border-line">
              {events.map((e) => (
                <li key={e.id} className="border-b border-line py-2.5 text-[13px]">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-fg-2">{fmtDateTime(e.createdAt)}</span>
                    <StatusText tone={e.level === "error" ? "danger" : "neutral"}>{e.level}</StatusText>
                    <span className="font-mono text-fg-3">{e.httpStatus ?? "—"}</span>
                  </p>
                  <p className="mt-0.5 font-mono break-words text-fg">
                    {e.code}
                    <span className="text-fg-3"> · {e.modelSlug ?? "—"}</span>
                  </p>
                  <p className="mt-0.5 break-words text-fg-2">{e.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <TableWrap label="Recent provider events" maxH="max-h-[60vh]" className="hidden md:block">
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
