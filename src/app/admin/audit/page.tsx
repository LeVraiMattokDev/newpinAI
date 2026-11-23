import { PageHeader, TableWrap, Td, Th, fmtDateTime } from "@/components/admin/kit";
import { listAudit } from "@/server/admin/service";
import { requireAdminPage } from "@/server/auth/guards";

export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  await requireAdminPage();
  const rows = await listAudit(200);
  return (
    <>
      <PageHeader title="Audit log" note="Every administrative change, newest first (latest 200)." />
      <TableWrap label="Audit log" maxH="max-h-[80vh]">
        <thead>
          <tr>
            <Th>Time</Th>
            <Th>Actor</Th>
            <Th>Action</Th>
            <Th>Target</Th>
            <Th>Metadata</Th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <Td colSpan={5} className="text-fg-3">
                Nothing recorded yet.
              </Td>
            </tr>
          ) : (
            rows.map((r) => {
              const meta = r.metadata ? JSON.stringify(r.metadata) : "";
              return (
                <tr key={r.id}>
                  <Td mono>{fmtDateTime(r.createdAt)}</Td>
                  <Td>{r.actorEmail ?? <span className="text-fg-3">system</span>}</Td>
                  <Td mono>{r.action}</Td>
                  <Td mono className="text-fg-2">{r.targetType ? `${r.targetType}${r.targetId ? `:${r.targetId.slice(0, 8)}` : ""}` : "—"}</Td>
                  <Td mono className="max-w-[48ch] truncate text-fg-2" >
                    <span title={meta}>{meta || "—"}</span>
                  </Td>
                </tr>
              );
            })
          )}
        </tbody>
      </TableWrap>
    </>
  );
}
