import type { Metadata } from "next";
import Link from "next/link";
import { DailyChart } from "@/components/account/daily-chart";
import { LocalTime } from "@/components/account/local-time";
import { currentTime } from "@/components/account/now";
import { PageHeading } from "@/components/account/section";
import { HistoryTable, ByModelTable } from "@/components/account/usage-tables";
import { authLink } from "@/components/auth/auth-shell";
import { CreditRule } from "@/components/ui/credit-rule";
import { Figure, StatusText } from "@/components/ui/misc";
import { formatMicros } from "@/lib/money";
import { requireUserPage } from "@/server/auth/guards";
import { getUsageSummary } from "@/server/billing/usage";
import { getModelCatalog } from "@/server/chat/models";

export const metadata: Metadata = { title: "Usage" };
export const dynamic = "force-dynamic";

function Block({ id, title, lead, children }: { id: string; title: string; lead?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-line py-8 lg:py-10">
      <h2 id={id} className="type-h3">
        {title}
      </h2>
      {lead ? <p className="mt-1.5 max-w-[64ch] text-sm text-fg-2">{lead}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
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

  return (
    <>
      <PageHeading title="Usage" lead="What your weekly credit has paid for, and what is left." />

      <section aria-label="Credit remaining" className="border-t border-line pt-8 pb-10">
        {canUse ? (
          <>
            <p className="font-mono text-[40px] leading-none font-medium tracking-tight sm:text-[56px]">
              {formatMicros(wallet.remaining)}
              <span className="ml-3 block font-sans text-base font-normal tracking-normal text-fg-2 sm:inline sm:text-lg">
                left of <span className="font-mono">{formatMicros(wallet.allowance)}</span>
              </span>
            </p>
            <div className="mt-8 max-w-4xl">
              <CreditRule allowance={wallet.allowance} remaining={wallet.remaining} reserved={wallet.reserved} />
            </div>
            <p className="mt-4 text-sm text-fg-2">
              Renews <LocalTime iso={wallet.periodEnd} preset="renewal" className="font-mono text-fg" />. Weekly credits don&apos;t roll over.
            </p>
            {wallet.reserved > 0 ? (
              <p className="mt-1 text-[13px] text-fg-3">
                {formatMicros(wallet.reserved, { precise: true })} is held by requests in progress and already left out of the figure above.
              </p>
            ) : null}
          </>
        ) : (
          <div className="max-w-xl">
            <p className="type-h2">No credit yet</p>
            <p className="mt-3 text-[15px] text-fg-2">
              Credit comes with the PinAI plan: $20 every week for $10 a month. During early access, plans are activated by the PinAI team and no card is
              needed. Once yours is active, your weekly credit appears here.
            </p>
            <p className="mt-3 text-sm">
              <Link href="/account/plan" className={authLink}>
                How to get a plan
              </Link>
            </p>
          </div>
        )}
      </section>

      <section aria-label="This week in figures" className="grid gap-x-12 lg:grid-cols-[minmax(0,520px)_1fr]">
        <div className="border-b border-line">
          <Figure label="Used this week" value={formatMicros(wallet.used, { precise: true })} note={canUse ? `${((wallet.used / Math.max(1, wallet.allowance)) * 100).toFixed(1)}% of the weekly credit` : undefined} />
          <Figure label="Held by requests in progress" value={formatMicros(wallet.reserved, { precise: true })} note="Released or settled when the reply ends" />
          <Figure label="Last 28 days" value={formatMicros(dailyTotal, { precise: true })} />
          <Figure
            label="Plan"
            value={
              hasPlan ? (
                <StatusText tone="success">Active · {subscription?.source === "manual" ? "manual activation" : subscription?.source}</StatusText>
              ) : subscription ? (
                <StatusText tone="neutral">Ended</StatusText>
              ) : (
                <StatusText tone="warn">No plan</StatusText>
              )
            }
            note={
              <Link href="/account/plan" className={authLink}>
                Plan details
              </Link>
            }
          />
        </div>
      </section>

      <div className="mt-8">
        <Block id="by-model" title="This week by model" lead="Settled requests since the week started.">
          {usage.byModel.length ? (
            <ByModelTable rows={usage.byModel} names={names} />
          ) : (
            <p className="text-sm text-fg-2">Nothing yet this week. Send a message in a chat and it shows up here.</p>
          )}
        </Block>

        <Block id="daily" title="Last 28 days" lead="Spend per day. The current credit week is in pink.">
          <DailyChart daily={usage.daily} weekStart={wallet.periodStart} now={now} />
        </Block>

        <Block id="history" title="Recent requests" lead="Your latest 100 requests, newest first.">
          {usage.history.length ? (
            <HistoryTable rows={usage.history} names={names} />
          ) : (
            <p className="text-sm text-fg-2">No requests yet.</p>
          )}
          <dl className="mt-6 max-w-[64ch] space-y-1.5 text-[13px] text-fg-3">
            <div>
              <dt className="inline font-mono text-fg-2">est.</dt>
              <dd className="inline"> — the provider did not report token counts, so the cost is estimated from the text, at the model&apos;s API price.</dd>
            </div>
            <div>
              <dt className="inline font-mono text-fg-2">Demo</dt>
              <dd className="inline"> — answered by the built-in demo model, not a real provider. The cost is simulated at real prices so you can see how credit works.</dd>
            </div>
          </dl>
          <p className="mt-1.5 max-w-[64ch] text-[13px] text-fg-3">No marker — the provider reported the exact token counts.</p>
        </Block>
      </div>
    </>
  );
}
