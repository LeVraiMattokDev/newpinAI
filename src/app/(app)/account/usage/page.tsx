import type { Metadata } from "next";
import Link from "next/link";
import { DailyChart } from "@/components/account/daily-chart";
import { LocalTime } from "@/components/account/local-time";
import { currentTime } from "@/components/account/now";
import { PageHeading } from "@/components/account/section";
import { HistoryTable, ByModelTable } from "@/components/account/usage-tables";
import { authLink } from "@/components/auth/auth-shell";
import { CreditRule } from "@/components/ui/credit-rule";
import { StatusText } from "@/components/ui/misc";
import { formatMicros, formatShare } from "@/lib/money";
import { requireUserPage } from "@/server/auth/guards";
import { getUsageSummary } from "@/server/billing/usage";
import { getModelCatalog } from "@/server/chat/models";

export const metadata: Metadata = { title: "Usage" };
export const dynamic = "force-dynamic";

const DEMO_NOTE = "Demo mode: replies are canned, not from a model. They are deducted from your weekly credit at the real price so you can see how credit works.";

function Block({ id, title, lead, children }: { id: string; title: string; lead?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-line py-6 lg:py-8">
      <h2 id={id} className="type-h3">
        {title}
      </h2>
      {lead ? <p className="mt-1.5 max-w-[64ch] text-sm text-fg-2 [text-wrap:balance]">{lead}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Stat({ label, note, children }: { label: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="border-t border-line py-3">
      <dt className="text-sm text-fg-2">{label}</dt>
      <dd className="mt-0.5">
        <span className="font-mono text-sm text-fg">{children}</span>
        {note ? <span className="block text-xs text-fg-3">{note}</span> : null}
      </dd>
    </div>
  );
}

export default async function UsagePage() {
  const user = await requireUserPage("/account/usage");
  const [usage, catalog] = await Promise.all([getUsageSummary(user.id), getModelCatalog(user).catch(() => ({ models: [] }))]);
  const names = Object.fromEntries(catalog.models.map((m) => [m.slug, m.displayName]));
  const { wallet, subscription } = usage;
  const hasPlan = subscription?.status === "active";
  const canUse = hasPlan || user.role === "admin";
  const dailyTotal = usage.daily.reduce((a, d) => a + (d.cost ?? 0), 0);
  const now = currentTime();
  // When the amount used is tiny, show "left" at the same precision as "used" so the two visibly reconcile.
  const leftText = wallet.used > 0 && wallet.used < 10_000 ? `$${(wallet.remaining / 1_000_000).toFixed(4)}` : formatMicros(wallet.remaining);

  return (
    <>
      <PageHeading title="Usage" lead="What your weekly credit has paid for, and what is left." />

      <section aria-label="Credit remaining" className="grid gap-x-6 gap-y-8 border-t border-line pt-6 pb-8 lg:grid-cols-12">
        {canUse ? (
          <>
            <div className="min-w-0 lg:col-span-8">
              <p className="font-mono text-[40px] leading-none font-medium tracking-tight sm:text-[56px]">
                {leftText}
                <span className="ml-3 block font-sans text-base font-normal tracking-normal text-fg-2 sm:inline sm:text-lg">
                  left of <span className="font-mono">{formatMicros(wallet.allowance)}</span>
                </span>
              </p>
              <div className="mt-8">
                <CreditRule allowance={wallet.allowance} remaining={wallet.remaining} reserved={wallet.reserved} />
                <p className="mt-1 text-xs text-fg-3">
                  Pin = credit left. The rule runs from $0 to your {formatMicros(wallet.allowance)} weekly credit
                  {wallet.reserved > 0 ? "; the hatched part is held by requests in progress" : ""}.
                </p>
              </div>
              <p className="mt-4 text-sm text-fg-2">
                Renews <LocalTime iso={wallet.periodEnd} preset="renewal" className="font-mono text-fg" />. Weekly credit doesn&apos;t roll over.
              </p>
            </div>
            <dl aria-label="This week in figures" className="min-w-0 border-b border-line lg:col-span-3 lg:col-start-10 lg:self-end">
              <Stat label="Used this week" note={`${formatShare(wallet.used, wallet.allowance)} of the weekly credit`}>
                {formatMicros(wallet.used, { precise: true })}
              </Stat>
              <Stat label="Held by requests in progress" note="Settled or released when the reply ends">
                {formatMicros(wallet.reserved, { precise: true })}
              </Stat>
              <Stat label="Last 28 days">{formatMicros(dailyTotal, { precise: true })}</Stat>
              <div className="border-t border-line py-3">
                <dt className="text-sm text-fg-2">Plan</dt>
                <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
                  {hasPlan ? <StatusText tone="success">Active</StatusText> : <StatusText tone="neutral">Admin access</StatusText>}
                  <Link href="/account/plan" className={`${authLink} text-xs`}>
                    Plan details
                  </Link>
                </dd>
              </div>
            </dl>
          </>
        ) : (
          <div className="max-w-xl lg:col-span-8">
            <p className="type-h2">No credit yet</p>
            <p className="mt-3 text-[15px] text-fg-2">
              Credit comes with the PinAI plan: $20 every week for $10 a month. During early access, plans are activated by the PinAI team and no card is
              needed. Once yours is active, your weekly credit appears here.
            </p>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-3 text-sm">
              <StatusText tone="warn">No plan</StatusText>
              <Link href="/account/plan" className={authLink}>
                How to get a plan
              </Link>
            </p>
          </div>
        )}
      </section>

      <div>
        <Block id="by-model" title="This week by model" lead="Settled requests since the week started.">
          {usage.byModel.length ? (
            <ByModelTable rows={usage.byModel} names={names} />
          ) : (
            <p className="text-sm text-fg-2">Nothing yet this week. Send a message in a chat and it shows up here.</p>
          )}
        </Block>

        <Block id="daily" title="Last 28 days" lead={usage.daily.filter((d) => (d.cost ?? 0) > 0 || (d.requests ?? 0) > 0).length >= 7 ? "Spend per day. The current credit week is in pink." : "Spend per day, for the days with activity. A chart appears once there are 7 days of activity."}>
          <DailyChart daily={usage.daily} weekStart={wallet.periodStart} now={now} />
        </Block>

        <Block id="history" title="Recent requests" lead="Your latest 100 requests, newest first.">
          {usage.history.length ? <HistoryTable rows={usage.history} names={names} /> : <p className="text-sm text-fg-2">No requests yet.</p>}
          <dl className="mt-6 max-w-[64ch] space-y-1.5 text-[13px] text-fg-3">
            <div>
              <dt className="inline font-mono text-fg-2">est.</dt>
              <dd className="inline"> — the provider did not report token counts, so the cost is estimated from the text, at the model&apos;s API price.</dd>
            </div>
            <div>
              <dt className="inline font-mono text-fg-2">Demo</dt>
              <dd className="inline"> — {DEMO_NOTE}</dd>
            </div>
          </dl>
          <p className="mt-1.5 max-w-[64ch] text-[13px] text-fg-3">No marker — the provider reported the exact token counts.</p>
        </Block>
      </div>
    </>
  );
}
