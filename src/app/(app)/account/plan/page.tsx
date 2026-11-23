import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/account/local-time";
import { PageHeading } from "@/components/account/section";
import { authLink } from "@/components/auth/auth-shell";
import { Figure, StatusText } from "@/components/ui/misc";
import { formatMicros } from "@/lib/money";
import { requireUserPage } from "@/server/auth/guards";
import { getWallet } from "@/server/billing/credits";
import { getSubscription } from "@/server/billing/usage";
import { getModelCatalog } from "@/server/chat/models";

export const metadata: Metadata = { title: "Plan" };
export const dynamic = "force-dynamic";

export default async function PlanPage() {
  const user = await requireUserPage("/account/plan");
  const [sub, wallet, catalog] = await Promise.all([getSubscription(user.id), getWallet(user.id), getModelCatalog(user).catch(() => ({ models: [] }))]);
  const active = sub?.status === "active";

  return (
    <>
      <PageHeading title="Plan" lead="One plan during early access." />

      <section aria-labelledby="plan-status" className="grid gap-x-12 gap-y-8 border-t border-line py-8 lg:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
        <div>
          <h2 id="plan-status" className="sr-only">
            Your plan
          </h2>
          <p className="type-h2">{active ? "PinAI" : "No plan yet"}</p>
          <div className="mt-5 border-b border-line">
            <Figure
              label="Status"
              value={
                active ? (
                  <StatusText tone="success">Active · {sub?.source === "manual" ? "manual activation" : sub?.source}</StatusText>
                ) : sub ? (
                  <StatusText tone="neutral">Ended</StatusText>
                ) : (
                  <StatusText tone="warn">No plan</StatusText>
                )
              }
            />
            <Figure label="Price" value="$10.00 / month" note="Not charged yet. Payments are not live." />
            <Figure label="Weekly credit" value={formatMicros(wallet.allowance)} note="Renewed every week, does not roll over" />
            {sub?.startedAt && active ? <Figure label="Active since" value={<LocalTime iso={sub.startedAt.toISOString()} preset="date" />} /> : null}
            {sub?.canceledAt ? <Figure label="Ended" value={<LocalTime iso={sub.canceledAt.toISOString()} preset="date" />} /> : null}
          </div>
          {!active ? (
            <div className="mt-6 max-w-[52ch] space-y-2 text-sm text-fg-2">
              <p className="font-medium text-fg">How to get a plan</p>
              <p>
                PinAI is in early access. Plans are activated by hand by the PinAI team, and no card is collected. Your account is ready: once the team
                activates your plan, chat and your weekly credit unlock on their own.
              </p>
            </div>
          ) : null}
        </div>

        <div>
          <h2 className="type-h3">What is included</h2>
          <ul className="mt-4 border-t border-line text-sm">
            <li className="flex justify-between gap-4 border-b border-line py-3">
              <span className="text-fg-2">API usage credit</span>
              <span className="font-mono">$20.00 every week</span>
            </li>
            {catalog.models.map((m) => (
              <li key={m.slug} className="flex justify-between gap-4 border-b border-line py-3">
                <span className="text-fg-2">Model</span>
                <span className="text-right font-medium">{m.displayName}</span>
              </li>
            ))}
            <li className="flex justify-between gap-4 border-b border-line py-3">
              <span className="text-fg-2">Custom harnesses</span>
              <span className="text-fg-3">Not available yet</span>
            </li>
          </ul>
          <p className="mt-4 max-w-[52ch] text-[13px] text-fg-3">
            Not unlimited: usage is capped by the weekly credit, spent at each model&apos;s API price. See{" "}
            <Link href="/account/usage" className={authLink}>
              Usage
            </Link>{" "}
            for the live balance.
          </p>
        </div>
      </section>
    </>
  );
}
