import type { DatabaseSync } from "node:sqlite";

import { hashPassword } from "./crypto";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "./demo-accounts";
import { executeDemoScenarioSync } from "./demo-scenario";
import { newId, nowIso } from "./util";
import type { AcceptanceStatus, AdoptionStatus, Scenario } from "./types";

interface SeedUser {
  id: string;
  email: string;
  name: string;
}

interface SeedProject {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  baselineVersion: string;
}

interface SeedTaskSpec {
  id: string;
  tenantId: string;
  projectId: string;
  ownerId: string;
  title: string;
  goal: string;
  scenario: Scenario;
  accepted: boolean;
  adoption: AdoptionStatus;
  shareWith: string[];
  minutesAgo: number;
  summaryOverride?: string;
}

const CHECK_TEMPLATE_ID = "tpl_node_test";

function isoAt(minutesAgo: number, offsetSeconds = 0): string {
  return new Date(Date.now() - minutesAgo * 60_000 + offsetSeconds * 1000).toISOString();
}

export function seedDatabase(db: DatabaseSync): void {
  const now = nowIso();
  const tenantAcme = newId("ten");
  const tenantBeta = newId("ten");
  db.prepare("INSERT INTO meta (key, value) VALUES (?, ?)").run("schema_version", "1");
  const insertTenant = db.prepare(
    "INSERT INTO tenants (id, name, slug, created_at) VALUES (?, ?, ?, ?)",
  );
  insertTenant.run(tenantAcme, "Acme Labs", "acme", now);
  insertTenant.run(tenantBeta, "Beta Studio", "beta", now);

  const users: SeedUser[] = [];
  const userByEmail = new Map<string, SeedUser>();
  for (const account of DEMO_ACCOUNTS) {
    if (userByEmail.has(account.email)) continue;
    const user: SeedUser = { id: newId("usr"), email: account.email, name: account.name };
    users.push(user);
    userByEmail.set(account.email, user);
    db.prepare(
      "INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    ).run(user.id, user.email, user.name, hashPassword(DEMO_PASSWORD), now);
  }

  const membership = db.prepare(
    "INSERT INTO memberships (tenant_id, user_id, role, created_at) VALUES (?, ?, ?, ?)",
  );
  membership.run(tenantAcme, userByEmail.get("admin@acme.test")!.id, "tenant_admin", now);
  membership.run(tenantAcme, userByEmail.get("dev@acme.test")!.id, "member", now);
  membership.run(tenantAcme, userByEmail.get("viewer@acme.test")!.id, "member", now);
  membership.run(tenantAcme, userByEmail.get("multi@demo.test")!.id, "member", now);
  membership.run(tenantBeta, userByEmail.get("admin@beta.test")!.id, "tenant_admin", now);
  membership.run(tenantBeta, userByEmail.get("multi@demo.test")!.id, "member", now);

  db.prepare(
    "INSERT INTO check_templates (id, name, version, command, args_json, timeout_seconds, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(CHECK_TEMPLATE_ID, "node-test", "1.0.0", "node", JSON.stringify(["--test"]), 30, now);

  const projectAcme: SeedProject = {
    id: newId("prj"),
    tenantId: tenantAcme,
    name: "Calculator 示例项目",
    description: "用于 Web MVP 的预置缺陷样例：修复 `add` 函数并通过 `node-test` 检查。",
    baselineVersion: "v1",
  };
  const projectBeta: SeedProject = {
    id: newId("prj"),
    tenantId: tenantBeta,
    name: "Calculator 示例项目 · Beta",
    description: "Beta 租户的隔离示例项目，用于验证租户边界。",
    baselineVersion: "v1",
  };
  const insertProject = db.prepare(
    "INSERT INTO projects (id, tenant_id, name, description, baseline_version, sample_key, check_template_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  );
  insertProject.run(
    projectAcme.id,
    projectAcme.tenantId,
    projectAcme.name,
    projectAcme.description,
    projectAcme.baselineVersion,
    "calculator",
    CHECK_TEMPLATE_ID,
    now,
  );
  insertProject.run(
    projectBeta.id,
    projectBeta.tenantId,
    projectBeta.name,
    projectBeta.description,
    projectBeta.baselineVersion,
    "calculator",
    CHECK_TEMPLATE_ID,
    now,
  );

  const addProjectMember = db.prepare(
    "INSERT INTO project_members (project_id, user_id, role, created_at) VALUES (?, ?, ?, ?)",
  );
  addProjectMember.run(projectAcme.id, userByEmail.get("admin@acme.test")!.id, "manager", now);
  addProjectMember.run(projectAcme.id, userByEmail.get("dev@acme.test")!.id, "executor", now);
  addProjectMember.run(projectAcme.id, userByEmail.get("viewer@acme.test")!.id, "viewer", now);
  addProjectMember.run(projectAcme.id, userByEmail.get("multi@demo.test")!.id, "executor", now);
  addProjectMember.run(projectBeta.id, userByEmail.get("admin@beta.test")!.id, "manager", now);
  addProjectMember.run(projectBeta.id, userByEmail.get("multi@demo.test")!.id, "viewer", now);

  const taskSpecs: SeedTaskSpec[] = [
    {
      id: newId("tsk"),
      tenantId: tenantAcme,
      projectId: projectAcme.id,
      ownerId: userByEmail.get("dev@acme.test")!.id,
      title: "修复 calculator 的加法错误",
      goal: "请检查 `src/calculator.js` 并修复 `add` 函数，使 `node --test` 通过。",
      scenario: "fix",
      accepted: true,
      adoption: "adopted",
      shareWith: ["viewer@acme.test", "admin@acme.test", "multi@demo.test"],
      minutesAgo: 42,
    },
    {
      id: newId("tsk"),
      tenantId: tenantAcme,
      projectId: projectAcme.id,
      ownerId: userByEmail.get("dev@acme.test")!.id,
      title: "核对基线检查状态",
      goal: "仅运行平台基线检查，确认当前基线是否通过；不要修改代码。",
      scenario: "diagnose",
      accepted: false,
      adoption: "unknown",
      shareWith: ["admin@acme.test", "multi@demo.test"],
      minutesAgo: 18,
    },
    {
      id: newId("tsk"),
      tenantId: tenantBeta,
      projectId: projectBeta.id,
      ownerId: userByEmail.get("admin@beta.test")!.id,
      title: "修复 calculator 的加法错误（Beta 样例）",
      goal: "修复 `add` 函数，让 `node --test` 通过。",
      scenario: "fix",
      accepted: false,
      adoption: "unknown",
      shareWith: ["multi@demo.test"],
      minutesAgo: 11,
    },
  ];

  for (const spec of taskSpecs) {
    seedCompletedTask(db, spec, userByEmail);
  }
}

function seedCompletedTask(
  db: DatabaseSync,
  spec: SeedTaskSpec,
  userByEmail: Map<string, SeedUser>,
): void {
  const runId = newId("run");
  const acceptedAt = spec.accepted ? isoAt(spec.minutesAgo - 4) : null;
  const createdAt = isoAt(spec.minutesAgo);
  const startAt = isoAt(spec.minutesAgo, 1);
  const finishAt = isoAt(spec.minutesAgo, 8);

  db.prepare(
    `INSERT INTO tasks
      (id, tenant_id, project_id, owner_id, title, goal, scenario, input_version,
       acceptance_status, return_reason, adoption_status, adoption_note, accepted_at, accepted_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    spec.id,
    spec.tenantId,
    spec.projectId,
    spec.ownerId,
    spec.title,
    spec.goal,
    spec.scenario,
    "v1",
    (spec.accepted ? "accepted" : "pending") as AcceptanceStatus,
    null,
    spec.adoption,
    null,
    acceptedAt,
    spec.accepted ? spec.ownerId : null,
    createdAt,
    finishAt,
  );

  const result = executeDemoScenarioSync(runId, spec.scenario);
  const summary = spec.summaryOverride ?? result.summary;

  db.prepare(
    `INSERT INTO runs
      (id, task_id, tenant_id, project_id, status, engine, input_version, check_template_id, check_template_version,
       summary, error_reason, created_at, started_at, finished_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    runId,
    spec.id,
    spec.tenantId,
    spec.projectId,
    "completed",
    "demo",
    "v1",
    CHECK_TEMPLATE_ID,
    "1.0.0",
    summary,
    null,
    createdAt,
    startAt,
    finishAt,
    finishAt,
  );

  const eventSpecs: Array<{ type: string; message: string; offset: number }> =
    spec.scenario === "fix"
      ? [
          { type: "run_created", message: "任务已提交，运行进入队列", offset: 0 },
          { type: "preparing", message: "准备运行环境", offset: 1 },
          { type: "running", message: "已创建独立工作副本，基线 v1 已复制", offset: 2 },
          { type: "file_read", message: "读取 `src/calculator.js` 与测试文件", offset: 3 },
          { type: "file_edit", message: "修复 `add` 函数：`a - b` → `a + b`", offset: 4 },
          {
            type: "check_started",
            message: "运行平台检查模板 `node-test` v1.0.0",
            offset: 5,
          },
          {
            type: result.check.verdict === "passed" ? "check_passed" : "check_failed",
            message:
              result.check.verdict === "passed"
                ? "检查通过：`node-test` 退出码 0"
                : "检查未通过：`node-test` 未通过",
            offset: 6,
          },
          { type: "completed", message: "结果已登记：差异与检查输出已保存", offset: 7 },
        ]
      : [
          { type: "run_created", message: "任务已提交，运行进入队列", offset: 0 },
          { type: "preparing", message: "准备运行环境", offset: 1 },
          { type: "running", message: "已创建独立工作副本，基线 v1 已复制", offset: 2 },
          {
            type: "file_read",
            message: "任务为仅诊断：读取文件但不修改代码",
            offset: 3,
          },
          {
            type: "check_started",
            message: "运行平台检查模板 `node-test` v1.0.0",
            offset: 4,
          },
          {
            type: "check_failed",
            message: "检查未通过：`node-test` 退出码 1",
            offset: 5,
          },
          {
            type: "completed",
            message: "结果已登记：未修改代码，检查输出已保存",
            offset: 6,
          },
        ];

  const insertEvent = db.prepare(
    "INSERT INTO run_events (id, run_id, seq, type, message, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  eventSpecs.forEach((event, index) => {
    insertEvent.run(
      newId("evt"),
      runId,
      index + 1,
      event.type,
      event.message,
      null,
      isoAt(spec.minutesAgo, event.offset),
    );
  });

  db.prepare(
    `INSERT INTO run_checks
      (id, run_id, template_id, template_version, template_name, command, args_json, verdict, exit_code, duration_ms, stdout, stderr, started_at, finished_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId("chk"),
    runId,
    CHECK_TEMPLATE_ID,
    "1.0.0",
    "node-test",
    result.check.command,
    JSON.stringify(result.check.args),
    result.check.verdict,
    result.check.exitCode,
    result.check.durationMs,
    result.check.stdout,
    result.check.stderr,
    isoAt(spec.minutesAgo, 5),
    isoAt(spec.minutesAgo, 6),
    isoAt(spec.minutesAgo, 6),
  );

  for (const artifact of result.artifacts) {
    db.prepare(
      "INSERT INTO run_artifacts (id, run_id, kind, name, rel_path, sha256, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      newId("art"),
      runId,
      artifact.kind,
      artifact.name,
      artifact.relPath,
      artifact.sha256,
      artifact.sizeBytes,
      isoAt(spec.minutesAgo, 7),
    );
  }

  for (const email of spec.shareWith) {
    const recipient = userByEmail.get(email);
    if (!recipient || recipient.id === spec.ownerId) continue;
    db.prepare(
      "INSERT OR IGNORE INTO task_shares (task_id, user_id, shared_by, created_at) VALUES (?, ?, ?, ?)",
    ).run(spec.id, recipient.id, spec.ownerId, isoAt(spec.minutesAgo, 8));
  }
}
