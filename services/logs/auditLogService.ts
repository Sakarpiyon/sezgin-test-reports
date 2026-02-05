import type { SupabaseClient } from "@supabase/supabase-js";

export type AuditLogAction = "CREATE" | "UPDATE" | "DELETE";

export type AuditLogPayload = {
  action: AuditLogAction;
  tableName: string;
  recordId?: string | null;
  actorId?: string | null;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  changes?: Record<string, unknown> | null;
};

export async function insertAuditLog(
  admin: SupabaseClient,
  payload: AuditLogPayload
) {
  const row = {
    user_id: payload.actorId ?? null,
    actor_id: payload.actorId ?? null,
    action: payload.action,
    table_name: payload.tableName,
    record_id: payload.recordId ?? null,
    old_data: payload.oldData ?? null,
    new_data: payload.newData ?? null,
    changes: payload.changes ?? null,
    created_at: new Date().toISOString(),
  };

  try {
    await admin.from("audit_logs").insert(row);
  } catch {
    // ignore logging failures
  }
}
