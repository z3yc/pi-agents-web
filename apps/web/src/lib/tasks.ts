import { writeAudit } from "./audit";
import { dbAll, dbGet, dbRun } from "./db";
import { AppError } from "./errors";
import { getProjectAccess, listProjectMembers } from "./projects";
import { appendRunEvent, kickQueue } from "./run-queue";
import type {
  AcceptanceStatus,
  AdoptionStatus,
  CheckTemplateRow,
  CheckVerdict,
  ProjectMemberRow,
  ProjectRole,
  ProjectRow,
  RunArtifactRow,
  RunCheckRow,
  RunEventRow,
  RunRow,
  RunStatus,
  Scenario,
  SessionContext,
  TaskListItem,
  TaskRow,
  TaskShareRow,
} from "./types";
import { newId, nowIso } from "./util";

export interface TaskDetail {
  task: TaskRow;
  project: ProjectRow;
  owner: { id: string; name: string; email: string };
  run: RunRow | null;
  events: RunEventRow[];
  checks: RunCheckRow[];
  artifacts: RunArtifactRow[];
  shares: TaskShareRow[];
  members: ProjectMemberRow[];
  isOwner: boolean;
  sharedToMe: boolean;
  projectRole: ProjectRole | null;
}

export function listAccessibleTasks(
  session: SessionContext,
  projectId?: string,
): TaskListItem[] {
  const userId = session.user.id;
  const tenantId = session.currentTenant.tenantId;
  const projectClause = projectId ? "AND t.project_id = ?" : "";
  const params: Array<string | number | null> = [
    userId,
    tenantId,
    userId,
    userId,
    userId,
  ];
  if (projectId) params.push(projectId);
  return dbAll<TaskListItem>(
    `SELECT t.id, t.title, t.goal, t.project_id, p.name AS project_name,
            t.owner_id, u.name AS owner_name, u.email AS owner_email,
            t.scenario, t.input_version, t.acceptance_status, t.adoption_status, t.created_at,
            (SELECT r.id FROM runs r WHERE r.task_id = t.id ORDER BY r.created_at DESC LIMIT 1) AS run_id,
            (SELECT r.status FROM runs r WHERE r.task_id = t.id ORDER BY r.created_at DESC LIMIT 1) AS run_status,
            (SELECT r.summary FROM runs r WHERE r.task_id = t.id ORDER BY r.created_at DESC LIMIT 1) AS run_summary,
            (SELECT c.verdict FROM run_checks c
              WHERE c.run_id = (SELECT r2.id FROM runs r2 WHERE r2.task_id = t.id ORDER BY r2.created_at DESC LIMIT 1)
              ORDER BY c.created_at DESC LIMIT 1) AS check_verdict,
            (SELECT COUNT(*) FROM task_shares s WHERE s.task_id = t.id) AS share_count,
            EXISTS (SELECT 1 FROM task_shares s WHERE s.task_id = t.id AND s.user_id = ?) AS shared_to_me
     FROM tasks t
     JOIN projects p ON p.id = t.project_id
     JOIN users u ON u.id = t.owner_id
     WHERE t.tenant_id = ?
       AND (
         t.owner_id = ?
         OR (
           EXISTS (SELECT 1 FROM task_shares s WHERE s.task_id = t.id AND s.user_id = ?)
           AND EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = t.project_id AND pm.user_id = ?)
         )
       )
       ${projectClause}
     ORDER BY t.created_at DESC`,
    ...params,
  );
}

export function getTaskDetail(
  taskId: string,
  session: SessionContext,
): TaskDetail | null {
  const task = dbGet<TaskRow>(
    "SELECT * FROM tasks WHERE id = ? AND tenant_id = ?",
    taskId,
    session.currentTenant.tenantId,
  );
  if (!task) return null;
  const isOwner = task.owner_id === session.user.id;
  const shared = dbGet<{ x: number }>(
    "SELECT 1 AS x FROM task_shares WHERE task_id = ? AND user_id = ?",
    taskId,
    session.user.id,
  );
  if (!isOwner) {
    if (!shared) return null;
    const membership = dbGet<{ x: number }>(
      "SELECT 1 AS x FROM project_members WHERE project_id = ? AND user_id = ?",
      task.project_id,
      session.user.id,
    );
    if (!membership) return null;
  }
  const project = dbGet<ProjectRow>("SELECT * FROM projects WHERE id = ?", task.project_id);
  const owner = dbGet<{ id: string; name: string; email: string }>(
    "SELECT id, name, email FROM users WHERE id = ?",
    task.owner_id,
  );
  if (!project || !owner) return null;
  const run =
    dbGet<RunRow>(
      "SELECT * FROM runs WHERE task_id = ? ORDER BY created_at DESC LIMIT 1",
      taskId,
    ) ?? null;
  const events = dbAll<RunEventRow>(
    "SELECT * FROM run_events WHERE run_id = ? ORDER BY seq ASC",
    run?.id ?? "",
  );
  const checks = dbAll<RunCheckRow>(
    "SELECT * FROM run_checks WHERE run_id = ? ORDER BY created_at ASC",
    run?.id ?? "",
  );
  const artifacts = dbAll<RunArtifactRow>(
    "SELECT * FROM run_artifacts WHERE run_id = ? ORDER BY created_at ASC, name ASC",
    run?.id ?? "",
  );
  const shares = isOwner
    ? dbAll<TaskShareRow>(
        `SELECT s.task_id, s.user_id, s.shared_by, s.created_at, u.name, u.email
         FROM task_shares s JOIN users u ON u.id = s.user_id
         WHERE s.task_id = ? ORDER BY s.created_at ASC`,
        taskId,
      )
    : [];
  const projectRole =
    dbGet<{ role: ProjectRole }>(
      "SELECT role FROM project_members WHERE project_id = ? AND user_id = ?",
      task.project_id,
      session.user.id,
    )?.role ?? null;
  return {
    task,
    project,
    owner,
    run,
    events,
    checks,
    artifacts,
    shares,
    members: isOwner ? listProjectMembers(task.project_id) : [],
    isOwner,
    sharedToMe: Boolean(shared),
    projectRole,
  };
}

function getOwnedTask(session: SessionContext, taskId: string): TaskRow {
  const task = dbGet<TaskRow>(
    "SELECT * FROM tasks WHERE id = ? AND tenant_id = ?",
    taskId,
    session.currentTenant.tenantId,
  );
  if (!task) throw new AppError("任务不存在", 404);
  if (task.owner_id !== session.user.id) {
    throw new AppError("只有任务所有者可以执行此操作", 403);
  }
  return task;
}

function getLatestRun(taskId: string): RunRow | null {
  return (
    dbGet<RunRow>(
      "SELECT * FROM runs WHERE task_id = ? ORDER BY created_at DESC LIMIT 1",
      taskId,
    ) ?? null
  );
}

export function createTask(
  session: SessionContext,
  projectId: string,
  input: { title: string; goal: string; scenario: Scenario },
): { taskId: string; runId: string } {
  const access = getProjectAccess(projectId, session);
  if (!access) throw new AppError("项目不存在", 404);
  if (access.role !== "manager" && access.role !== "executor") {
    throw new AppError("只读成员不能创建任务", 403);
  }
  const title = input.title.trim();
  const goal = input.goal.trim();
  if (!title) throw new AppError("任务标题不能为空");
  if (title.length > 120) throw new AppError("任务标题不能超过 120 个字符");
  if (!goal) throw new AppError("任务目标不能为空");
  if (goal.length > 4000) throw new AppError("任务目标不能超过 4000 个字符");
  const template = dbGet<CheckTemplateRow>(
    "SELECT * FROM check_templates WHERE id = ?",
    access.project.check_template_id,
  );
  if (!template) throw new AppError("项目检查模板不可用", 500);
  const now = nowIso();
  const taskId = newId("tsk");
  const runId = newId("run");
  dbRun(
    `INSERT INTO tasks
      (id, tenant_id, project_id, owner_id, title, goal, scenario, input_version,
       acceptance_status, return_reason, adoption_status, adoption_note, accepted_at, accepted_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, 'unknown', NULL, NULL, NULL, ?, ?)`,
    taskId,
    session.currentTenant.tenantId,
    projectId,
    session.user.id,
    title,
    goal,
    input.scenario,
    access.project.baseline_version,
    now,
    now,
  );
  dbRun(
    `INSERT INTO runs
      (id, task_id, tenant_id, project_id, status, engine, input_version, check_template_id, check_template_version,
       summary, error_reason, created_at, started_at, finished_at, updated_at)
     VALUES (?, ?, ?, ?, 'queued', 'demo', ?, ?, ?, NULL, NULL, ?, NULL, NULL, ?)`,
    runId,
    taskId,
    session.currentTenant.tenantId,
    projectId,
    access.project.baseline_version,
    template.id,
    template.version,
    now,
    now,
  );
  appendRunEvent(runId, "run_created", "任务已提交，运行进入队列");
  writeAudit({
    tenantId: session.currentTenant.tenantId,
    actorId: session.user.id,
    action: "task.create",
    objectType: "task",
    objectId: taskId,
    metadata: { projectId, runId, scenario: input.scenario },
  });
  kickQueue();
  return { taskId, runId };
}

export function acceptTask(session: SessionContext, taskId: string): void {
  const task = getOwnedTask(session, taskId);
  const run = getLatestRun(task.id);
  if (!run || run.status !== "completed") {
    throw new AppError("运行尚未完成，暂不能接受", 409);
  }
  const now = nowIso();
  dbRun(
    "UPDATE tasks SET acceptance_status = 'accepted', return_reason = NULL, accepted_at = ?, accepted_by = ?, updated_at = ? WHERE id = ?",
    now,
    session.user.id,
    now,
    task.id,
  );
  writeAudit({
    tenantId: task.tenant_id,
    actorId: session.user.id,
    action: "task.accept",
    objectType: "task",
    objectId: task.id,
  });
}

export function returnTask(
  session: SessionContext,
  taskId: string,
  reason: string,
): void {
  const task = getOwnedTask(session, taskId);
  const run = getLatestRun(task.id);
  if (!run || run.status !== "completed") {
    throw new AppError("运行尚未完成，暂不能退回", 409);
  }
  const cleanReason = reason.trim();
  if (!cleanReason) throw new AppError("退回时必须填写原因");
  if (cleanReason.length > 1000) throw new AppError("退回原因不能超过 1000 个字符");
  const now = nowIso();
  dbRun(
    "UPDATE tasks SET acceptance_status = 'returned', return_reason = ?, accepted_at = NULL, accepted_by = NULL, updated_at = ? WHERE id = ?",
    cleanReason,
    now,
    task.id,
  );
  writeAudit({
    tenantId: task.tenant_id,
    actorId: session.user.id,
    action: "task.return",
    objectType: "task",
    objectId: task.id,
    metadata: { reason: cleanReason },
  });
}

export function setAdoption(
  session: SessionContext,
  taskId: string,
  status: AdoptionStatus,
  note: string,
): void {
  const task = getOwnedTask(session, taskId);
  const run = getLatestRun(task.id);
  if (!run || run.status !== "completed") {
    throw new AppError("运行尚未完成，暂不能登记采用状态", 409);
  }
  const cleanNote = note.trim();
  if (cleanNote.length > 500) throw new AppError("采用备注不能超过 500 个字符");
  dbRun(
    "UPDATE tasks SET adoption_status = ?, adoption_note = ?, updated_at = ? WHERE id = ?",
    status,
    cleanNote || null,
    nowIso(),
    task.id,
  );
  writeAudit({
    tenantId: task.tenant_id,
    actorId: session.user.id,
    action: "task.adoption",
    objectType: "task",
    objectId: task.id,
    metadata: { status },
  });
}

export function shareTask(
  session: SessionContext,
  taskId: string,
  userId: string,
): void {
  const task = getOwnedTask(session, taskId);
  if (userId === session.user.id) throw new AppError("不能共享给自己");
  const member = dbGet<{ role: ProjectRole }>(
    "SELECT role FROM project_members WHERE project_id = ? AND user_id = ?",
    task.project_id,
    userId,
  );
  if (!member) throw new AppError("只能共享给项目成员", 400);
  dbRun(
    "INSERT OR IGNORE INTO task_shares (task_id, user_id, shared_by, created_at) VALUES (?, ?, ?, ?)",
    task.id,
    userId,
    session.user.id,
    nowIso(),
  );
  writeAudit({
    tenantId: task.tenant_id,
    actorId: session.user.id,
    action: "task.share.add",
    objectType: "task",
    objectId: task.id,
    metadata: { userId },
  });
}

export function unshareTask(
  session: SessionContext,
  taskId: string,
  userId: string,
): void {
  const task = getOwnedTask(session, taskId);
  dbRun(
    "DELETE FROM task_shares WHERE task_id = ? AND user_id = ?",
    task.id,
    userId,
  );
  writeAudit({
    tenantId: task.tenant_id,
    actorId: session.user.id,
    action: "task.share.remove",
    objectType: "task",
    objectId: task.id,
    metadata: { userId },
  });
}

export function getArtifactForSession(
  artifactId: string,
  session: SessionContext,
): { artifact: RunArtifactRow; task: TaskRow } | null {
  const artifact = dbGet<RunArtifactRow>(
    "SELECT * FROM run_artifacts WHERE id = ?",
    artifactId,
  );
  if (!artifact) return null;
  const run = dbGet<RunRow>("SELECT * FROM runs WHERE id = ?", artifact.run_id);
  if (!run) return null;
  const task = dbGet<TaskRow>(
    "SELECT * FROM tasks WHERE id = ? AND tenant_id = ?",
    run.task_id,
    session.currentTenant.tenantId,
  );
  if (!task) return null;
  if (task.owner_id !== session.user.id) {
    const shared = dbGet<{ x: number }>(
      "SELECT 1 AS x FROM task_shares WHERE task_id = ? AND user_id = ?",
      task.id,
      session.user.id,
    );
    if (!shared) return null;
    const membership = dbGet<{ x: number }>(
      "SELECT 1 AS x FROM project_members WHERE project_id = ? AND user_id = ?",
      task.project_id,
      session.user.id,
    );
    if (!membership) return null;
  }
  return { artifact, task };
}

export type { AcceptanceStatus, CheckVerdict, RunStatus };
