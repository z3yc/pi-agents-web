import { dbRun } from "./db";
import type { AuditInput } from "./types";
import { newId, nowIso } from "./util";

export function writeAudit(input: AuditInput): void {
  dbRun(
    "INSERT INTO audit_events (id, tenant_id, actor_id, action, object_type, object_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    newId("aud"),
    input.tenantId,
    input.actorId,
    input.action,
    input.objectType,
    input.objectId,
    input.metadata ? JSON.stringify(input.metadata) : null,
    nowIso(),
  );
}
