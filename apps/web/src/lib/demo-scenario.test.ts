import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { executeDemoScenarioSync } from "./demo-scenario";
import { getDataDir } from "./paths";

let dataDir = "";

beforeAll(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "pi-agents-demo-"));
  process.env.PI_AGENTS_DATA_DIR = dataDir;
});

afterAll(() => {
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.PI_AGENTS_DATA_DIR;
});

describe("demo scenario", () => {
  it("fixes the calculator bug and passes the real node --test check", () => {
    const result = executeDemoScenarioSync("run_fix_test", "fix");
    expect(result.check.verdict).toBe("passed");
    expect(result.check.exitCode).toBe(0);
    expect(result.diff.patch).toContain("-  return a - b;");
    expect(result.diff.patch).toContain("+  return a + b;");
    expect(result.diff.changedFiles).toEqual([
      expect.objectContaining({ path: "src/calculator.js" }),
    ]);
    expect(result.artifacts.map((artifact) => artifact.name).sort()).toEqual([
      "check-output.txt",
      "patch.diff",
    ]);
    expect(fs.existsSync(path.join(getDataDir(), "runs", "run_fix_test"))).toBe(false);
  });

  it("runs a baseline-only diagnosis without changing files", () => {
    const result = executeDemoScenarioSync("run_diagnose_test", "diagnose");
    expect(result.check.verdict).toBe("failed");
    expect(result.check.exitCode).not.toBe(0);
    expect(result.diff.patch).toBe("");
    expect(result.artifacts.map((artifact) => artifact.name)).toEqual([
      "check-output.txt",
    ]);
  });
});
