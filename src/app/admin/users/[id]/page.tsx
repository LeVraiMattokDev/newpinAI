import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader, Row, Section, TableWrap, Td, Th, fmtDateTime, usd } from "@/components/admin/kit";
import { UserActions } from "@/components/admin/user-actions";
import { StatusText } from "@/components/ui/misc";
import { getUserDetail, getSettingsSnapshot } from "@/server/admin/service";
import { subscriptionCapacity } from "@/server/billing/credits";
import { requireAdminPage } from "@/server/auth/guards";
import { AppError } from "@/server/lib/errors";

export const metadata = { title: "User" };

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  let d;
  try {
    d = await getUserDetail(id);
  } catch (e) {
    if (e instanceof AppError && e.code === "not_found") notFound();
    throw e;
  }
  const [settings, capacity] = await Promise.all([getSettingsSnapshot(), subscriptionCapacity()]);
  const { user, usage } = d;
  const hasPlan = usage.subscription?.status === "active";
  const w = usage.wallet;

  return (
    <>
      <p className="mb-2 text-[13px]">
        <Link href="/admin/users" className="text-fg-2 no-underline hover:text-fg">
          ← Users
        </Link>
      </p>
      <PageHeader
        title={user.name}
        note={
          <>
            <span className="font-mono">{user.email}</span>
          </>
        }
        actions={<StatusText tone={user.status === "active" ? "success" : "danger"}>{user.status === "active" ? "Active" : "Suspended"}</StatusText>}
      />
      <p className="mb-2 border-l-2 border-line-strong pl-3 text-sm text-fg-2">Conversation content is private and not visible to administrators.</p>

      <Section title="Profile" className="mt-4">
        <dl className="grid gap-x-10 md:grid-cols-2">
          <div className="border-t border-line">
            <Row label="User ID">{user.id}</Row>
            <Row label="Role">{user.role === "admin" ? "Administrator" : "User"}</Row>
            <Row label="Created">{fmtDateTime(user.createdAt)}</Row>
          </div>
          <div className="border-t border-line">
            <Row label="Last active">{fmtDateTime(user.lastActiveAt)}</Row>
            <Row label="Conversations" note="Count only; content is not accessible">{d.conversationCount}</Row>
            <Row label="Plan">{hasPlan ? "PinAI (active)" : "None"}</Row>
          </div>
        </dl>
      </Section>

      <Section title="Plan and access">
        <UserActions
          userId={user.id}
          name={user.name}
          isSelf={user.id === admin.id}
          role={user.role}
          status={user.status}
          hasPlan={hasPlan}
          overrideMicros={user.weeklyAllowanceOverride}
          planDefaultMicros={settings.plan.weeklyAllowance}
          capacity={capacity}
        />
      </Section>

      <Section title="Usage this week" note={`Window ${fmtDateTime(w.periodStart)} to ${fmtDateTime(w.periodEnd)}`}>
        <dl className="grid gap-x-10 md:grid-cols-2">
          <div className="border-t border-line">
            <Row label="Used">{usd(w.used)}</Row>
            <Row label="Allowance" note={user.weeklyAllowanceOverride !== null ? "Per-user override" : "Plan default"}>
              {usd(w.allowance)}
            </Row>
          </div>
          <div className="border-t border-line">
            <Row label="Reserved (in flight)">{usd(w.reserved)}</Row>
            <Row label="Remaining">{usd(w.remaining)}</Row>
          </div>
        </dl>
        <h3 className="mt-6 mb-2 text-[13px] font-medium text-fg-2">By model</h3>
        <TableWrap label="Usage by model" maxH="max-h-64">
          <thead>
            <tr>
              <Th>Model</Th>
              <Th right>Requests</Th>
              <Th right>Input tokens</Th>
              <Th right>Output tokens</Th>
              <Th right>Cost</Th>
            </tr>
          </thead>
          <tbody>
            {usage.byModel.length === 0 ? (
              <tr>
                <Td colSpan={5} className="text-fg-3">
                  No usage in this window.
                </Td>
              </tr>
            ) : (
              usage.byModel.map((m) => (
                <tr key={m.modelSlug}>
                  <Td mono>{m.modelSlug}</Td>
                  <Td right mono>{m.requests}</Td>
                  <Td right mono>{(m.inputTokens ?? 0).toLocaleString("en-US")}</Td>
                  <Td right mono>{(m.outputTokens ?? 0).toLocaleString("en-US")}</Td>
                  <Td right mono>{usd(m.cost ?? 0)}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Section>

      <Section title="Recent ledger" note="Latest 100 requests. Metadata only, with no link to conversations.">
        <TableWrap label="Recent ledger" maxH="max-h-96">
          <thead>
            <tr>
              <Th>Time</Th>
              <Th>Model</Th>
              <Th>Kind</Th>
              <Th>Status</Th>
              <Th>Cost source</Th>
              <Th right>In</Th>
              <Th right>Out</Th>
              <Th right>Cost</Th>
            </tr>
          </thead>
          <tbody>
            {usage.history.length === 0 ? (
              <tr>
                <Td colSpan={8} className="text-fg-3">
                  No requests yet.
                </Td>
              </tr>
            ) : (
              usage.history.map((h) => (
                <tr key={h.id}>
                  <Td mono>{fmtDateTime(h.createdAt)}</Td>
                  <Td mono>{h.modelSlug}</Td>
                  <Td>{h.kind}</Td>
                  <Td>
                    {h.outcome === "failed" ? <StatusText tone="danger">failed</StatusText> : <span className="text-fg-2">{h.outcome ?? h.status}</span>}
                  </Td>
                  <Td className="text-fg-2">{h.costSource ?? "—"}</Td>
                  <Td right mono>{h.inputTokens ?? 0}</Td>
                  <Td right mono>{h.outputTokens ?? 0}</Td>
                  <Td right mono>{usd(h.cost ?? 0)}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Section>

      <Section title="Subscription history">
        <TableWrap label="Subscription history" maxH="max-h-64">
          <thead>
            <tr>
              <Th>Status</Th>
              <Th>Source</Th>
              <Th>Started</Th>
              <Th>Canceled</Th>
            </tr>
          </thead>
          <tbody>
            {d.subscriptions.length === 0 ? (
              <tr>
                <Td colSpan={4} className="text-fg-3">
                  No plans yet.
                </Td>
              </tr>
            ) : (
              d.subscriptions.map((s) => (
                <tr key={s.id}>
                  <Td>
                    <StatusText tone={s.status === "active" ? "success" : "neutral"}>{s.status}</StatusText>
                  </Td>
                  <Td>{s.source}</Td>
                  <Td mono>{fmtDateTime(s.startedAt)}</Td>
                  <Td mono>{fmtDateTime(s.canceledAt)}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Section>

      <Section title="Audit trail" note="Administrative actions that targeted this user.">
        <TableWrap label="Audit trail" maxH="max-h-80">
          <thead>
            <tr>
              <Th>Time</Th>
              <Th>Action</Th>
              <Th>Actor</Th>
              <Th>Metadata</Th>
            </tr>
          </thead>
          <tbody>
            {d.audit.length === 0 ? (
              <tr>
                <Td colSpan={4} className="text-fg-3">
                  No administrative actions yet.
                </Td>
              </tr>
            ) : (
              d.audit.map((a) => (
                <tr key={a.id}>
                  <Td mono>{fmtDateTime(a.createdAt)}</Td>
                  <Td mono>{a.action}</Td>
                  <Td mono className="text-fg-3">{a.actorId ? a.actorId.slice(0, 8) : "system"}</Td>
                  <Td mono className="max-w-[40ch] truncate text-fg-2">{a.metadata ? JSON.stringify(a.metadata) : "—"}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Section>
    </>
  );
}
