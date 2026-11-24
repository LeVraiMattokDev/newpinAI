import Link from "next/link";
import { BudgetBar } from "@/components/admin/budget-bar";
import { Notice, PageHeader, Row, Section, fmtDateTime, usd } from "@/components/admin/kit";
import { StatusText } from "@/components/ui/misc";
import { getOverview } from "@/server/admin/service";
import { requireAdminPage } from "@/server/auth/guards";

export const metadata = { title: "Overview" };

export default async function OverviewPage() {
  await requireAdminPage();
  const o = await getOverview();
  const t = o.totals;
  const p = o.provider;
  const mrr = (t.theoreticalMrrCents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
  const lowBudget = p ? p.remaining / Math.max(1, p.budget) < 0.2 : false;
  // The single accent mark: a nearly empty budget, then a full plan capacity. Errors are always danger-coloured.
  const attention: "budget" | "capacity" | null = lowBudget ? "budget" : o.capacity.available === 0 ? "capacity" : null;

  const providerTone = o.services.provider === "ok" ? "success" : o.services.provider === "error" ? "danger" : o.services.provider === "demo" ? "warn" : "neutral";
  const providerWord =
    o.services.provider === "demo" ? "Demo provider (built in)" : o.services.provider === "ok" ? "Connected" : o.services.provider === "error" ? "Connection error" : o.services.provider === "unknown" ? "Not yet tested" : "Not connected";

  return (
    <>
      <PageHeader title="Overview" note="Operational ledger. Figures come from the local credit ledger, not from the provider." />

      {o.mode === "demo" ? (
        <Notice tone="warn" className="mb-8 max-w-[68ch]">
          <p role="status">
            Demo mode: replies are canned, not from a model. They are deducted from your weekly credit at the real price so you can see how credit works.{" "}
            <Link href="/admin/provider" className="text-fg underline decoration-line-strong underline-offset-[3px] hover:decoration-accent">
              Go to provider
            </Link>
          </p>
        </Notice>
      ) : null}

      <Section title="Ledger" className="border-t-0 pt-0">
        {/* One grid, shared row tracks: hairlines line up across both columns. */}
        <dl className="grid gap-x-10 border-t border-line md:grid-flow-col md:grid-rows-6">
          <Row label="Total users" note="All registered accounts">{t.users}</Row>
          <Row label="Active users, 7 days" note="Sent at least one request">{t.activeUsers7d}</Row>
          <Row label="Active plans" note={`Capacity limit ${o.capacity.limit}`}>{o.capacity.active}</Row>
          <Row label="Plan slots free" accent={attention === "capacity"} note="Open to new subscribers">{o.capacity.available}</Row>
          <Row label="Monthly recurring revenue" note="Theoretical: payments not live">{mrr}</Row>
          <Row label="Plan allowance" note="Per subscriber, per week">{usd(o.plan.weeklyAllowance)}</Row>
          <Row label="Requests, 7 days" note="Chat requests sent">{t.requests7d}</Row>
          <Row label="Provider errors, 7 days" danger={t.providerErrors7d > 0} note={t.providerErrors7d ? <Link href="/admin/provider#events" className="text-fg-2 underline">View events</Link> : "None recorded"}>
            {t.providerErrors7d}
          </Row>
          <Row label="Consumption, 7 days" note={`Real ${usd(t.cost7d - t.demoCost7d)} · Demo ${usd(t.demoCost7d)}`}>{usd(t.cost7d)}</Row>
          <Row label="Estimated cost events" note="Awaiting provider reconciliation">{t.estimatedEvents7d}</Row>
          <Row label="Provider budget remaining" accent={attention === "budget"} note={p ? `${p.label} · ${p.budgetPeriod}` : "No provider account"}>
            {p ? `${usd(p.remaining)} of ${usd(p.budget)}` : "—"}
          </Row>
          <Row label="Next provider renewal" note={p ? "Budget period resets" : "No provider account"}>{p ? fmtDateTime(p.periodEnd) : "—"}</Row>
        </dl>
        {p ? (
          <div className="mt-6 max-w-2xl">
            <p className="mb-1 text-[13px] text-fg-2">Provider budget this {p.budgetPeriod === "weekly" ? "week" : "month"}</p>
            <BudgetBar budget={p.budget} used={p.periodUsed} reserved={p.periodReserved} reserve={p.reserve} attention={attention === "budget"} />
          </div>
        ) : null}
      </Section>

      <Section title="Services">
        <dl className="border-t border-line md:w-[calc(50%-1.25rem)]">
          <Row label="Database">
            <StatusText tone={o.services.database === "ok" ? "success" : "danger"}>{o.services.database === "ok" ? "Operational" : "Unreachable"}</StatusText>
          </Row>
          <Row label="Provider mode">
            <StatusText tone={o.mode === "demo" ? "warn" : "success"}>{o.mode === "demo" ? "Demo" : "Live"}</StatusText>
          </Row>
          <Row label="Provider connection">
            <StatusText tone={providerTone}>{providerWord}</StatusText>
          </Row>
        </dl>
      </Section>
    </>
  );
}
