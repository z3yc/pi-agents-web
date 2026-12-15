export type TenantRole = "tenant_admin" | "member";
export type ProjectRole = "manager" | "executor" | "viewer";
export type RunStatus =
  | "queued"
  | "preparing"
  | "running"
  | "verifying"
  | "completed"
  | "failed"
  | "interrupted";
export type CheckVerdict = "passed" | "failed" | "not_run" | "interrupted" | "error";
export type AcceptanceStatus = "pending" | "accepted" | "returned";
export type AdoptionStatus = "unknown" | "planned" | "adopted" | "not_adopted";
export type Scenario = "fix" | "diagnose";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: string;
}

export interface MembershipInfo {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  role: TenantRole;
}

export interface SessionContext {
  user: SessionUser;
  memberships: MembershipInfo[];
  currentTenant: MembershipInfo;
  tokenHash: string;
}

export interface ProjectRow {
  id: string;
  tenant_id: string;
  name: string;
  description: string;
  baseline_version: string;
  sample_key: string;
  check_template_id: string;
  created_at: string;
}

export interface CheckTemplateRow {
  id: string;
  name: string;
  version: string;
  command: string;
  args_json: string;
  timeout_seconds: number;
  created_at: string;
}

export interface ProjectMemberRow {
  project_id: string;
  user_id: string;
  role: ProjectRole;
  created_at: string;
  name: string;
  email: string;
}

export interface TaskRow {
  id: string;
  tenant_id: string;
  project_id: string;
  owner_id: string;
  title: string;
  goal: string;
  scenario: Scenario;
  input_version: string;
  acceptance_status: AcceptanceStatus;
  return_reason: string | null;
  adoption_status: AdoptionStatus;
  adoption_note: string | null;
  accepted_at: string | null;
  accepted_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface RunRow {
  id: string;
  task_id: string;
  tenant_id: string;
  project_id: string;
  status: RunStatus;
  engine: string;
  input_version: string;
  check_template_id: string;
  check_template_version: string;
  summary: string | null;
  error_reason: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  updated_at: string;
}

export interface RunEventRow {
  id: string;
  run_id: string;
  seq: number;
  type: string;
  message: string;
  payload_json: string | null;
  created_at: string;
}

export interface RunCheckRow {
  id: string;
  run_id: string;
  template_id: string;
  template_version: string;
  template_name: string;
  command: string;
  args_json: string;
  verdict: CheckVerdict;
  exit_code: number | null;
  duration_ms: number | null;
  stdout: string | null;
  stderr: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface RunArtifactRow {
  id: string;
  run_id: string;
  kind: string;
  name: string;
  rel_path: string;
  sha256: string;
  size_bytes: number;
  created_at: string;
}

export interface TaskShareRow {
  task_id: string;
  user_id: string;
  shared_by: string;
  created_at: string;
  name: string;
  email: string;
}

export interface TaskListItem {
  id: string;
  title: string;
  goal: string;
  project_id: string;
  project_name: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
  scenario: Scenario;
  input_version: string;
  acceptance_status: AcceptanceStatus;
  adoption_status: AdoptionStatus;
  created_at: string;
  run_id: string | null;
  run_status: RunStatus | null;
  run_summary: string | null;
  check_verdict: CheckVerdict | null;
  share_count: number;
  shared_to_me: number;
}

export interface ProjectListItem extends ProjectRow {
  role: ProjectRole | null;
  is_tenant_admin: boolean;
  task_count: number;
  active_count: number;
  member_count: number;
}

export interface AuditInput {
  tenantId: string | null;
  actorId: string | null;
  action: string;
  objectType: string;
  objectId: string;
  metadata?: Record<string, unknown>;
}
