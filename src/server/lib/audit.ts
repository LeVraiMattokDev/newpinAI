import "server-only";
import { db, schema } from "@/server/db";
import type { Tx } from "@/server/db";

export async function audit(
  entry: { actorId: string | null; action: string; targetType?: string; targetId?: string; metadata?: Record<string, unknown> },
  tx?: Tx,
) {
  await (tx ?? db).insert(schema.auditLogs).values({
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType ?? null,
    targetId: entry.targetId ?? null,
    metadata: entry.metadata ?? {},
  });
}
