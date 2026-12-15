import fs from "node:fs";
import path from "node:path";

export function getDataDir(): string {
  const dir = process.env.PI_AGENTS_DATA_DIR
    ? path.resolve(process.env.PI_AGENTS_DATA_DIR)
    : path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getArtifactsRoot(): string {
  const dir = path.join(getDataDir(), "artifacts");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getArtifactsDir(runId: string): string {
  const dir = path.join(getArtifactsRoot(), runId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getRunsDataDir(): string {
  const dir = path.join(getDataDir(), "runs");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getWorkspaceDir(runId: string): string {
  return path.join(getRunsDataDir(), runId, "workspace");
}

export function getSampleProjectDir(): string {
  return path.join(process.cwd(), "fixtures", "sample-project");
}
