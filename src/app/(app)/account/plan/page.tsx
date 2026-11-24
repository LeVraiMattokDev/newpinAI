import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/account/local-time";
import { Fact, Facts, PageHeading } from "@/components/account/section";
import { authLink } from "@/components/auth/auth-shell";
import { StatusText } from "@/components/ui/misc";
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

      <div className="grid max-w-[880px] gap-x-12 gap-y-10 border-t border-line py-8 lg:grid-cols-2">
        <section aria-labelledby="plan-status">
          <h2 id="plan-status" className="sr-only">
            Your plan
          </h2>
          <p className="type-h2 font-mono lg:flex lg:h-9 lg:items-end">$10.00 / month</p>
          <Facts className="mt-5">
            <Fact label="Status" note={active ? "Early access: activated by the PinAI team, no card charged yet." : undefined}>
              {active ? <StatusText tone="success">Active</StatusText> : <StatusText tone="warn">No plan</StatusText>}
            </Fact>
            {active && sub?.startedAt ? (
              <Fact label="Active since">
                <LocalTime iso={sub.startedAt.toISOString()} preset="date" className="font-mono" />
              </Fact>
            ) : null}
            {!active && sub?.canceledAt ? (
              <Fact label="Last plan ended">
                <LocalTime iso={sub.canceledAt.toISOString()} preset="date" className="font-mono" />
              </Fact>
            ) : null}
          </Facts>
          {!active ? (
            <div className="mt-6 max-w-[52ch] space-y-2 text-sm text-fg-2">
              <p className="font-medium text-fg">How to get a plan</p>
              <p>
                PinAI is in early access. Plans are activated by hand by the PinAI team, and no card is collected. Your account is ready: once the team
                activates your plan, chat and your weekly credit unlock on their own.
              </p>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="plan-included">
          <h2 id="plan-included" className="type-h3 lg:flex lg:h-9 lg:items-end">
            What is included
          </h2>
          <Facts className="mt-5">
            <Fact label="Weekly credit" mono note="Renews every week, does not roll over">
              {formatMicros(wallet.allowance)}
            </Fact>
            <Fact label="Models">{catalog.models.length ? catalog.models.map((m) => m.displayName).join(", ") : "None available right now"}</Fact>
          </Facts>
          <p className="mt-4 max-w-[52ch] text-[13px] text-fg-3">
            Not unlimited: usage is capped by the weekly credit, spent at each model&apos;s API price. See{" "}
            <Link href="/account/usage" className={authLink}>
              Usage
            </Link>{" "}
            for the live balance.
          </p>
        </section>
      </div>
    </>
  );
}
