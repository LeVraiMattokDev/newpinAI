import Link from "next/link";
import { BudgetBar } from "@/components/admin/budget-bar";
import { PageHeader, Row, Section, fmtDateTime, usd } from "@/components/admin/kit";
import { buttonClasses } from "@/components/ui/button";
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
  // The single accent mark: provider errors first, then a nearly empty budget, then a full plan capacity.
  const attention: "errors" | "budget" | "capacity" | null =
    t.providerErrors7d > 0 ? "errors" : lowBudget ? "budget" : o.capacity.available === 0 ? "capacity" : null;

  const providerTone = o.services.provider === "ok" ? "success" : o.services.provider === "error" ? "danger" : o.services.provider === "demo" ? "warn" : "neutral";
  const providerWord =
    o.services.provider === "demo" ? "Demo provider (built in)" : o.services.provider === "ok" ? "Connected" : o.services.provider === "error" ? "Connection error" : o.services.provider === "unknown" ? "Not yet tested" : "Not connected";

  return (
    <>
      <PageHeader title="Overview" note="Operational ledger. Figures come from the local credit ledger, not from the provider." />

      {o.mode === "demo" ? (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-warn px-4 py-4">
          <div>
            <p className="text-base font-semibold text-warn">Demo mode</p>
            <p className="mt-0.5 text-sm text-fg">Demo mode: replies come from the built-in demo provider, not real models.</p>
            <p className="mt-0.5 text-[13px] text-fg-3">No real credits are consumed. Connect a provider and switch to live mode when you are ready.</p>
          </div>
          <Link href="/admin/provider" className={buttonClasses("secondary", "md", "no-underline")}>
            Go to provider
          </Link>
        </div>
      ) : null}

      <Section title="Ledger" className="border-t-0 pt-0">
        <dl className="grid gap-x-10 md:grid-cols-2">
          <div className="border-t border-line">
            <Row label="Total users">{t.users}</Row>
            <Row label="Active users, 7 days" note="Sent at least one request">{t.activeUsers7d}</Row>
            <Row label="Active plans / capacity limit" accent={attention === "capacity"} note={`${o.capacity.available} slots free`}>
              {o.capacity.active} / {o.capacity.limit}
            </Row>
            <Row label="Monthly recurring revenue" note="Theoretical — payments not live">{mrr}</Row>
            <Row label="Requests, 7 days">{t.requests7d}</Row>
            <Row label="Provider errors, 7 days" accent={attention === "errors"} note={t.providerErrors7d ? <Link href="/admin/provider#events" className="text-fg-2 underline">View events</Link> : undefined}>
              {t.providerErrors7d}
            </Row>
          </div>
          <div className="border-t border-line">
            <Row label="Consumption, 7 days" note={`Real ${usd(t.cost7d - t.demoCost7d)} · Demo ${usd(t.demoCost7d)}`}>{usd(t.cost7d)}</Row>
            <Row label="Estimated cost events" note="Provider did not report usage; awaiting reconciliation">{t.estimatedEvents7d}</Row>
            <Row label="Provider budget remaining" accent={attention === "budget"} note={p ? `${p.label} · ${p.budgetPeriod}` : "No provider account"}>
              {p ? `${usd(p.remaining)} of ${usd(p.budget)}` : "—"}
            </Row>
            <Row label="Next provider renewal">{p ? fmtDateTime(p.periodEnd) : "—"}</Row>
            <Row label="Plan allowance" note="Per subscriber, per week">{usd(o.plan.weeklyAllowance)}</Row>
          </div>
        </dl>
        {p ? (
          <div className="mt-6 max-w-2xl">
            <p className="mb-1 text-[13px] text-fg-2">Provider budget this {p.budgetPeriod === "weekly" ? "week" : "month"}</p>
            <BudgetBar budget={p.budget} used={p.periodUsed} reserved={p.periodReserved} reserve={p.reserve} attention={attention === "budget"} />
          </div>
        ) : null}
      </Section>

      <Section title="Services">
        <dl className="max-w-xl">
          <div className="border-t border-line" />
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
