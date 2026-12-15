import { writeAudit } from "./audit";
import { dbAll, dbGet, dbRun } from "./db";
import { AppError } from "./errors";
import type {
  CheckTemplateRow,
  ProjectListItem,
  ProjectMemberRow,
  ProjectRole,
  ProjectRow,
  SessionContext,
} from "./types";
import { newId, nowIso } from "./util";

export interface ProjectAccess {
  project: ProjectRow;
  role: ProjectRole | null;
  isTenantAdmin: boolean;
}

export interface TenantUserRow {
  id: string;
  name: string;
  email: string;
  tenant_role: "tenant_admin" | "member";
}

export function listProjects(session: SessionContext): ProjectListItem[] {
  const userId = session.user.id;
  const tenantId = session.currentTenant.tenantId;
  const isAdmin = session.currentTenant.role === "tenant_admin";
  const rows = dbAll<ProjectRow & {
    role: ProjectRole | null;
    member_count: number;
    task_count: number;
    active_count: number;
  }>(
    `SELECT p.id, p.tenant_id, p.name, p.description, p.baseline_version, p.sample_key,
            p.check_template_id, p.created_at,
            pm.role AS role,
            (SELECT COUNT(*) FROM project_members x WHERE x.project_id = p.id) AS member_count,
            (SELECT COUNT(*) FROM tasks t
              WHERE t.project_id = p.id
                AND (t.owner_id = ? OR EXISTS (SELECT 1 FROM task_shares s WHERE s.task_id = t.id AND s.user_id = ?))
            ) AS task_count,
            (SELECT COUNT(*) FROM runs r JOIN tasks t2 ON t2.id = r.task_id
              WHERE r.project_id = p.id AND r.status IN ('queued','preparing','running','verifying')
                AND (t2.owner_id = ? OR EXISTS (SELECT 1 FROM task_shares s2 WHERE s2.task_id = t2.id AND s2.user_id = ?))
            ) AS active_count
     FROM projects p
     LEFT JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
     WHERE p.tenant_id = ? ${isAdmin ? "" : "AND pm.role IS NOT NULL"}
     ORDER BY p.created_at DESC`,
    userId,
    userId,
    userId,
    userId,
    userId,
    tenantId,
  );
  return rows.map((row) => ({
    ...row,
    is_tenant_admin: isAdmin,
  }));
}

export function getProjectAccess(
  projectId: string,
  session: SessionContext,
): ProjectAccess | null {
  const project = dbGet<ProjectRow>(
    "SELECT * FROM projects WHERE id = ? AND tenant_id = ?",
    projectId,
    session.currentTenant.tenantId,
  );
  if (!project) return null;
  const isTenantAdmin = session.currentTenant.role === "tenant_admin";
  const member = dbGet<{ role: ProjectRole }>(
    "SELECT role FROM project_members WHERE project_id = ? AND user_id = ?",
    projectId,
    session.user.id,
  );
  if (!isTenantAdmin && !member) return null;
  return { project, role: member?.role ?? null, isTenantAdmin };
}

export function getProjectCheckTemplate(projectId: string): CheckTemplateRow | null {
  const row = dbGet<CheckTemplateRow>(
    `SELECT ct.* FROM check_templates ct
     JOIN projects p ON p.check_template_id = ct.id
     WHERE p.id = ?`,
    projectId,
  );
  return row ?? null;
}

export function listProjectMembers(projectId: string): ProjectMemberRow[] {
  return dbAll<ProjectMemberRow>(
    `SELECT pm.project_id, pm.user_id, pm.role, pm.created_at, u.name, u.email
     FROM project_members pm JOIN users u ON u.id = pm.user_id
     WHERE pm.project_id = ?
     ORDER BY CASE pm.role WHEN 'manager' THEN 0 WHEN 'executor' THEN 1 ELSE 2 END, u.name`,
    projectId,
  );
}

export function listTenantUsers(tenantId: string): TenantUserRow[] {
  return dbAll<TenantUserRow>(
    `SELECT u.id, u.name, u.email, m.role AS tenant_role
     FROM memberships m JOIN users u ON u.id = m.user_id
     WHERE m.tenant_id = ?
     ORDER BY u.name`,
    tenantId,
  );
}

function requireTenantAdmin(session: SessionContext): void {
  if (session.currentTenant.role !== "tenant_admin") {
    throw new AppError("只有租户管理员可以执行此操作", 403);
  }
}

export function createProject(
  session: SessionContext,
  input: { name: string; description: string },
): ProjectRow {
  requireTenantAdmin(session);
  const name = input.name.trim();
  const description = input.description.trim();
  if (!name) throw new AppError("项目名称不能为空");
  if (name.length > 80) throw new AppError("项目名称不能超过 80 个字符");
  if (description.length > 500) throw new AppError("项目描述不能超过 500 个字符");
  const template = dbGet<CheckTemplateRow>(
    "SELECT * FROM check_templates WHERE name = 'node-test' ORDER BY created_at DESC LIMIT 1",
  );
  if (!template) throw new AppError("平台检查模板不可用，请联系管理员", 500);
  const projectId = newId("prj");
  const now = nowIso();
  dbRun(
    `INSERT INTO projects (id, tenant_id, name, description, baseline_version, sample_key, check_template_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    projectId,
    session.currentTenant.tenantId,
    name,
    description,
    "v1",
    "calculator",
    template.id,
    now,
  );
  dbRun(
    "INSERT INTO project_members (project_id, user_id, role, created_at) VALUES (?, ?, ?, ?)",
    projectId,
    session.user.id,
    "manager",
    now,
  );
  writeAudit({
    tenantId: session.currentTenant.tenantId,
    actorId: session.user.id,
    action: "project.create",
    objectType: "project",
    objectId: projectId,
    metadata: { name },
  });
  const project = dbGet<ProjectRow>("SELECT * FROM projects WHERE id = ?", projectId);
  if (!project) throw new AppError("项目创建失败", 500);
  return project;
}

export function addOrUpdateProjectMember(
  session: SessionContext,
  projectId: string,
  userId: string,
  role: ProjectRole,
): void {
  requireTenantAdmin(session);
  const access = getProjectAccess(projectId, session);
  if (!access) throw new AppError("项目不存在", 404);
  const target = dbGet<{ id: string }>(
    "SELECT user_id AS id FROM memberships WHERE tenant_id = ? AND user_id = ?",
    session.currentTenant.tenantId,
    userId,
  );
  if (!target) throw new AppError("该用户不属于当前租户", 400);
  dbRun(
    `INSERT INTO project_members (project_id, user_id, role, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(project_id, user_id) DO UPDATE SET role = excluded.role`,
    projectId,
    userId,
    role,
    nowIso(),
  );
  writeAudit({
    tenantId: session.currentTenant.tenantId,
    actorId: session.user.id,
    action: "project.member.upsert",
    objectType: "project",
    objectId: projectId,
    metadata: { userId, role },
  });
}

export function removeProjectMember(
  session: SessionContext,
  projectId: string,
  userId: string,
): void {
  requireTenantAdmin(session);
  const access = getProjectAccess(projectId, session);
  if (!access) throw new AppError("项目不存在", 404);
  const member = dbGet<{ role: ProjectRole }>(
    "SELECT role FROM project_members WHERE project_id = ? AND user_id = ?",
    projectId,
    userId,
  );
  if (!member) throw new AppError("该成员不在项目中", 404);
  if (member.role === "manager") {
    const managers = dbGet<{ c: number }>(
      "SELECT COUNT(*) AS c FROM project_members WHERE project_id = ? AND role = 'manager'",
      projectId,
    );
    if ((managers?.c ?? 0) <= 1) {
      throw new AppError("项目至少需要保留一名项目管理者");
    }
  }
  dbRun(
    "DELETE FROM project_members WHERE project_id = ? AND user_id = ?",
    projectId,
    userId,
  );
  // Losing project membership must also revoke shared task access in that project.
  dbRun(
    `DELETE FROM task_shares
     WHERE user_id = ?
       AND task_id IN (SELECT id FROM tasks WHERE project_id = ?)`,
    userId,
    projectId,
  );
  writeAudit({
    tenantId: session.currentTenant.tenantId,
    actorId: session.user.id,
    action: "project.member.remove",
    objectType: "project",
    objectId: projectId,
    metadata: { userId },
  });
}
