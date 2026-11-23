import Link from "next/link";
import { PageHeader, TableWrap, Td, Th, fmtDate, usd } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { StatusText } from "@/components/ui/misc";
import { searchUsers } from "@/server/admin/service";
import { requireAdminPage } from "@/server/auth/guards";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.slice(0, 100) ?? "";
  const users = await searchUsers(q, 100);
  return (
    <>
      <PageHeader title="Users" note="Profiles and usage metadata only. Conversation content is private and not visible to administrators." />
      <form role="search" method="get" className="mb-4 flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">
          Search users by name or email
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search name or email"
          className="h-9 min-w-0 flex-1 rounded-[2px] border border-line-strong bg-surface px-3 text-[15px] text-fg placeholder:text-fg-3 hover:border-fg-3 focus-visible:border-accent focus-visible:outline-none sm:text-sm"
        />
        <Button type="submit" variant="secondary">
          Search
        </Button>
        {q ? (
          <Link href="/admin/users" className="inline-flex h-9 items-center px-2 text-sm text-fg-2 no-underline hover:text-fg">
            Clear
          </Link>
        ) : null}
      </form>
      <TableWrap label="Users" maxH="max-h-[75vh]">
        <thead>
          <tr>
            <Th>Name</Th>
            <Th>Email</Th>
            <Th>Role</Th>
            <Th>Status</Th>
            <Th>Plan</Th>
            <Th right>Used / allowance</Th>
            <Th>Renews</Th>
            <Th>Created</Th>
          </tr>
        </thead>
        <tbody>
          {users.length === 0 ? (
            <tr>
              <Td colSpan={8} className="text-fg-3">
                No users match “{q}”.
              </Td>
            </tr>
          ) : (
            users.map((u) => (
              <tr key={u.id} className="hover:bg-surface-2/50">
                <Td>
                  <Link href={`/admin/users/${u.id}`} className="font-medium text-fg underline decoration-line-strong hover:decoration-accent">
                    {u.name}
                  </Link>
                </Td>
                <Td className="text-fg-2">{u.email}</Td>
                <Td>{u.role === "admin" ? "Admin" : "User"}</Td>
                <Td>
                  <StatusText tone={u.status === "active" ? "success" : "danger"}>{u.status === "active" ? "Active" : "Suspended"}</StatusText>
                </Td>
                <Td>{u.hasActivePlan ? "PinAI" : <span className="text-fg-3">None</span>}</Td>
                <Td right mono>
                  {u.hasActivePlan && u.walletAllowance !== null ? `${usd(u.walletUsed ?? 0)} / ${usd(u.walletAllowance)}` : "—"}
                </Td>
                <Td mono>{u.hasActivePlan ? fmtDate(u.walletPeriodEnd) : "—"}</Td>
                <Td mono>{fmtDate(u.createdAt)}</Td>
              </tr>
            ))
          )}
        </tbody>
      </TableWrap>
      <p className="mt-2 text-xs text-fg-3">
        {users.length} shown{users.length === 100 ? " (limit 100; refine the search)" : ""}. Renewal is the end of the current weekly credit window.
      </p>
    </>
  );
}
