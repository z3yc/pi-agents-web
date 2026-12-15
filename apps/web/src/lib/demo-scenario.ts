import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createTwoFilesPatch } from "diff";

import {
  getArtifactsDir,
  getDataDir,
  getSampleProjectDir,
  getWorkspaceDir,
} from "./paths";
import type { CheckVerdict, Scenario } from "./types";

const FIX_FUNCTION = `export function add(a, b) {
  return a - b;
}`;
const FIXED_FUNCTION = `export function add(a, b) {
  return a + b;
}`;

export interface CheckRunResult {
  verdict: CheckVerdict;
  exitCode: number | null;
  durationMs: number;
  stdout: string;
  stderr: string;
  command: string;
  args: string[];
  timedOut: boolean;
}

export interface DiffResult {
  patch: string;
  changedFiles: Array<{ path: string; additions: number; deletions: number }>;
}

export interface ArtifactDraft {
  kind: string;
  name: string;
  relPath: string;
  sha256: string;
  sizeBytes: number;
}

export interface DemoScenarioResult {
  scenario: Scenario;
  check: CheckRunResult;
  diff: DiffResult;
  artifacts: ArtifactDraft[];
  summary: string;
  workspaceKept: boolean;
}

function walkFiles(root: string, base = ""): string[] {
  if (!fs.existsSync(root)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const abs = path.join(root, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...walkFiles(abs, rel));
    else out.push(rel);
  }
  return out.sort();
}

export function prepareWorkspace(runId: string): string {
  const workspace = getWorkspaceDir(runId);
  fs.rmSync(workspace, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(workspace), { recursive: true });
  fs.cpSync(getSampleProjectDir(), workspace, { recursive: true });
  return workspace;
}

export function applyDemoFix(workspace: string): boolean {
  const target = path.join(workspace, "src", "calculator.js");
  const source = fs.readFileSync(target, "utf8");
  if (!source.includes(FIX_FUNCTION)) return false;
  fs.writeFileSync(target, source.replace(FIX_FUNCTION, FIXED_FUNCTION), "utf8");
  return true;
}

export function runNodeTest(workspace: string): CheckRunResult {
  const started = Date.now();
  const result = spawnSync(process.execPath, ["--test"], {
    cwd: workspace,
    encoding: "utf8",
    timeout: 30_000,
    windowsHide: true,
    env: {
      PATH: process.env.PATH ?? "",
      SystemRoot: process.env.SystemRoot ?? "",
      TEMP: process.env.TEMP ?? "",
      TMP: process.env.TMP ?? "",
      NODE_ENV: "test",
    },
  });
  const durationMs = Date.now() - started;
  const timedOut = Boolean(
    result.error && (result.error as NodeJS.ErrnoException).code === "ETIMEDOUT",
  );
  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  let verdict: CheckVerdict;
  if (timedOut) verdict = "interrupted";
  else if (result.error) verdict = "error";
  else if (result.status === 0) verdict = "passed";
  else verdict = "failed";
  return {
    verdict,
    exitCode: typeof result.status === "number" ? result.status : null,
    durationMs,
    stdout,
    stderr,
    command: "node",
    args: ["--test"],
    timedOut,
  };
}

function countPatchLines(patch: string): { additions: number; deletions: number } {
  let additions = 0;
  let deletions = 0;
  for (const line of patch.split("\n")) {
    if (line.startsWith("+") && !line.startsWith("+++")) additions += 1;
    if (line.startsWith("-") && !line.startsWith("---")) deletions += 1;
  }
  return { additions, deletions };
}

export function computeDemoDiff(workspace: string): DiffResult {
  const baseline = getSampleProjectDir();
  const baseFiles = walkFiles(baseline);
  const workFiles = walkFiles(workspace);
  const all = Array.from(new Set([...baseFiles, ...workFiles])).sort();
  const patches: string[] = [];
  const changedFiles: DiffResult["changedFiles"] = [];
  for (const rel of all) {
    const beforePath = path.join(baseline, rel);
    const afterPath = path.join(workspace, rel);
    const before = fs.existsSync(beforePath) ? fs.readFileSync(beforePath, "utf8") : "";
    const after = fs.existsSync(afterPath) ? fs.readFileSync(afterPath, "utf8") : "";
    if (before === after) continue;
    const patch = createTwoFilesPatch(`a/${rel}`, `b/${rel}`, before, after, "", "", {
      context: 3,
    });
    patches.push(patch);
    changedFiles.push({ path: rel, ...countPatchLines(patch) });
  }
  return { patch: patches.join("\n"), changedFiles };
}

export function writeArtifacts(
  runId: string,
  check: CheckRunResult,
  diff: DiffResult,
): ArtifactDraft[] {
  const dir = getArtifactsDir(runId);
  const dataDir = getDataDir();
  const drafts: ArtifactDraft[] = [];
  const put = (kind: string, name: string, content: string) => {
    const abs = path.join(dir, name);
    fs.writeFileSync(abs, content, "utf8");
    const bytes = Buffer.byteLength(content, "utf8");
    drafts.push({
      kind,
      name,
      relPath: path.relative(dataDir, abs).replace(/\\/g, "/"),
      sha256: createHash("sha256").update(content, "utf8").digest("hex"),
      sizeBytes: bytes,
    });
  };
  if (diff.patch.trim().length > 0) put("diff", "patch.diff", diff.patch);
  const output = [
    `$ ${check.command} ${check.args.join(" ")}`,
    `exit_code: ${check.exitCode ?? "null"}`,
    `verdict: ${check.verdict}`,
    "",
    "[stdout]",
    check.stdout.trimEnd(),
    "",
    "[stderr]",
    check.stderr.trimEnd(),
    "",
  ].join("\n");
  put("log", "check-output.txt", output);
  return drafts;
}

export function cleanupWorkspace(runId: string): void {
  fs.rmSync(path.join(getWorkspaceDir(runId), ".."), { recursive: true, force: true });
}

export function buildSummary(scenario: Scenario, check: CheckRunResult, changed: number): string {
  if (scenario === "diagnose") {
    return check.verdict === "passed"
      ? "仅执行基线检查：平台检查模板 `node-test` 通过，未修改代码。"
      : "仅执行基线检查：平台检查模板 `node-test` 未通过，当前基线存在失败断言；未修改代码。";
  }
  if (check.verdict === "passed") {
    return "已修复 `src/calculator.js` 中 `add` 函数的计算错误，平台检查模板 `node-test` 通过；差异、检查输出与证据已保存。";
  }
  return `已尝试修复示例缺陷（改动 ${changed} 个文件），但平台检查模板 \`node-test\` ${check.verdict === "failed" ? "未通过" : "未能正常完成"}；请查看检查输出。`;
}

export function executeDemoScenarioSync(
  runId: string,
  scenario: Scenario,
): DemoScenarioResult {
  const workspace = prepareWorkspace(runId);
  let fixed = false;
  try {
    if (scenario === "fix") fixed = applyDemoFix(workspace);
    else fixed = false;
    const check = runNodeTest(workspace);
    const diff = computeDemoDiff(workspace);
    const artifacts = writeArtifacts(runId, check, diff);
    const summary = buildSummary(scenario, check, diff.changedFiles.length);
    return { scenario, check, diff, artifacts, summary, workspaceKept: false };
  } finally {
    void fixed;
    cleanupWorkspace(runId);
  }
}
