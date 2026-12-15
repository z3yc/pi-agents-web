import { dbAll, dbGet, dbRun } from "./db";
import {
  applyDemoFix,
  buildSummary,
  cleanupWorkspace,
  computeDemoDiff,
  prepareWorkspace,
  runNodeTest,
  writeArtifacts,
} from "./demo-scenario";
import type {
  CheckTemplateRow,
  ProjectRow,
  RunRow,
  TaskRow,
} from "./types";
import { newId, nowIso, sleep } from "./util";

const ACTIVE_STATUSES = "'preparing','running','verifying'";

type GlobalWithQueue = typeof globalThis & {
  __piAgentsQueueStarted?: boolean;
};

export function appendRunEvent(runId: string, type: string, message: string): void {
  const row = dbGet<{ next_seq: number }>(
    "SELECT COALESCE(MAX(seq), 0) + 1 AS next_seq FROM run_events WHERE run_id = ?",
    runId,
  );
  dbRun(
    "INSERT INTO run_events (id, run_id, seq, type, message, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    newId("evt"),
    runId,
    row?.next_seq ?? 1,
    type,
    message,
    null,
    nowIso(),
  );
}

function setRunStatus(runId: string, status: string): void {
  dbRun("UPDATE runs SET status = ?, updated_at = ? WHERE id = ?", status, nowIso(), runId);
}

function reconcileInterruptedRuns(): void {
  const stale = dbAll<{ id: string }>(
    `SELECT id FROM runs WHERE status IN (${ACTIVE_STATUSES})`,
  );
  for (const run of stale) {
    appendRunEvent(run.id, "interrupted", "服务重启或执行器失联，运行已中断（不自动续跑）");
    dbRun(
      "UPDATE runs SET status = 'interrupted', error_reason = ?, finished_at = ?, updated_at = ? WHERE id = ?",
      "服务重启或执行器失联",
      nowIso(),
      nowIso(),
      run.id,
    );
  }
}

function activeCounts(tenantId: string): { global: number; tenant: number } {
  const global = dbGet<{ c: number }>(
    `SELECT COUNT(*) AS c FROM runs WHERE status IN (${ACTIVE_STATUSES})`,
  );
  const tenant = dbGet<{ c: number }>(
    `SELECT COUNT(*) AS c FROM runs WHERE status IN (${ACTIVE_STATUSES}) AND tenant_id = ?`,
    tenantId,
  );
  return { global: global?.c ?? 0, tenant: tenant?.c ?? 0 };
}

/**
 * Pick queued runs in FIFO order. Global concurrency 2; per-tenant 1.
 * The demo engine is deliberately single-process and in-memory; on restart
 * active runs become interrupted and queued runs may start again.
 */
export function tick(): void {
  const queued = dbAll<{ id: string; tenant_id: string }>(
    "SELECT id, tenant_id FROM runs WHERE status = 'queued' ORDER BY created_at ASC",
  );
  for (const run of queued) {
    const counts = activeCounts(run.tenant_id);
    if (counts.global >= 2) break;
    if (counts.tenant >= 1) continue;
    void startRun(run.id);
  }
}

export function ensureQueue(): void {
  const g = globalThis as GlobalWithQueue;
  if (g.__piAgentsQueueStarted) return;
  g.__piAgentsQueueStarted = true;
  reconcileInterruptedRuns();
  setInterval(() => {
    try {
      tick();
    } catch (error) {
      console.error("[demo-queue] tick failed", error);
    }
  }, 700);
  tick();
}

export function kickQueue(): void {
  ensureQueue();
  tick();
}

async function startRun(runId: string): Promise<void> {
  const startedAt = nowIso();
  const claimed = dbRun(
    "UPDATE runs SET status = 'preparing', started_at = ?, updated_at = ? WHERE id = ? AND status = 'queued'",
    startedAt,
    startedAt,
    runId,
  );
  if (claimed.changes === 0) return;
  const run = dbGet<RunRow>("SELECT * FROM runs WHERE id = ?", runId);
  if (!run) return;
  const task = dbGet<TaskRow>("SELECT * FROM tasks WHERE id = ?", run.task_id);
  if (!task) {
    dbRun(
      "UPDATE runs SET status = 'failed', error_reason = ?, finished_at = ?, updated_at = ? WHERE id = ?",
      "任务不存在",
      nowIso(),
      nowIso(),
      runId,
    );
    return;
  }
  const project = dbGet<ProjectRow>("SELECT * FROM projects WHERE id = ?", run.project_id);
  const template = dbGet<CheckTemplateRow>(
    "SELECT * FROM check_templates WHERE id = ?",
    run.check_template_id,
  );
  const templateName = template?.name ?? "node-test";
  const templateVersion = template?.version ?? run.check_template_version;

  try {
    appendRunEvent(runId, "preparing", "准备运行环境");
    await sleep(400);
    const workspace = prepareWorkspace(runId);
    appendRunEvent(
      runId,
      "running",
      `已创建独立工作副本，基线 ${project?.baseline_version ?? run.input_version} 已复制`,
    );
    setRunStatus(runId, "running");
    await sleep(380);

    if (task.scenario === "fix") {
      appendRunEvent(runId, "file_read", "读取 `src/calculator.js` 与测试文件");
      await sleep(320);
      applyDemoFix(workspace);
      appendRunEvent(runId, "file_edit", "修复 `add` 函数：`a - b` → `a + b`");
      await sleep(360);
    } else {
      appendRunEvent(runId, "file_read", "任务为仅诊断：读取文件但不修改代码");
      await sleep(380);
    }

    setRunStatus(runId, "verifying");
    appendRunEvent(
      runId,
      "check_started",
      `运行平台检查模板 \`${templateName}\` v${templateVersion}`,
    );
    await sleep(450);
    const checkStartedAt = nowIso();
    const check = runNodeTest(workspace);
    const checkFinishedAt = nowIso();
    const diff = computeDemoDiff(workspace);
    const artifacts = writeArtifacts(runId, check, diff);

    dbRun(
      `INSERT INTO run_checks
        (id, run_id, template_id, template_version, template_name, command, args_json, verdict, exit_code, duration_ms, stdout, stderr, started_at, finished_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      newId("chk"),
      runId,
      run.check_template_id,
      templateVersion,
      templateName,
      check.command,
      JSON.stringify(check.args),
      check.verdict,
      check.exitCode,
      check.durationMs,
      check.stdout,
      check.stderr,
      checkStartedAt,
      checkFinishedAt,
      checkFinishedAt,
    );
    for (const artifact of artifacts) {
      dbRun(
        "INSERT INTO run_artifacts (id, run_id, kind, name, rel_path, sha256, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        newId("art"),
        runId,
        artifact.kind,
        artifact.name,
        artifact.relPath,
        artifact.sha256,
        artifact.sizeBytes,
        nowIso(),
      );
    }

    const verdictOk = check.verdict === "passed" || check.verdict === "failed";
    const summary = buildSummary(task.scenario, check, diff.changedFiles.length);
    if (verdictOk) {
      appendRunEvent(
        runId,
        check.verdict === "passed" ? "check_passed" : "check_failed",
        check.verdict === "passed"
          ? `检查通过：\`${templateName}\` 退出码 ${check.exitCode ?? 0}`
          : `检查未通过：\`${templateName}\` 退出码 ${check.exitCode ?? "未知"}`,
      );
      await sleep(220);
      dbRun(
        "UPDATE runs SET status = 'completed', summary = ?, error_reason = NULL, finished_at = ?, updated_at = ? WHERE id = ?",
        summary,
        nowIso(),
        nowIso(),
        runId,
      );
      appendRunEvent(runId, "completed", "结果已登记：差异与检查输出已保存");
    } else {
      appendRunEvent(
        runId,
        "check_failed",
        check.timedOut
          ? `检查超时：\`${templateName}\` 超过模板超时时间`
          : `检查异常：\`${templateName}\` 未产生有效结果`,
      );
      dbRun(
        "UPDATE runs SET status = 'failed', summary = ?, error_reason = ?, finished_at = ?, updated_at = ? WHERE id = ?",
        summary,
        check.timedOut ? "检查超时" : "检查未产生有效结果",
        nowIso(),
        nowIso(),
        runId,
      );
      appendRunEvent(runId, "failed", "运行未正常完成：检查未产生有效结果");
    }
  } catch (error) {
    console.error("[demo-engine] run failed", runId, error);
    appendRunEvent(runId, "failed", "运行执行失败：执行器内部错误");
    dbRun(
      "UPDATE runs SET status = 'failed', error_reason = ?, finished_at = ?, updated_at = ? WHERE id = ?",
      "执行器内部错误",
      nowIso(),
      nowIso(),
      runId,
    );
  } finally {
    cleanupWorkspace(runId);
    tick();
  }
}
