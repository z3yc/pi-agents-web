import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closeDbForTests, dbAll, dbGet, getDb } from "./db";
import { removeProjectMember } from "./projects";
import { getArtifactForSession, getTaskDetail, listAccessibleTasks } from "./tasks";
import type {
  MembershipInfo,
  ProjectRole,
  SessionContext,
  TenantRole,
  UserRow,
} from "./types";

let dataDir = "";

beforeAll(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "pi-agents-access-"));
  process.env.PI_AGENTS_DATA_DIR = dataDir;
  getDb();
});

afterAll(() => {
  closeDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.PI_AGENTS_DATA_DIR;
});

function sessionFor(email: string, tenantSlug: string): SessionContext {
  const user = dbGet<Pick<UserRow, "id" | "email" | "name">>(
    "SELECT id, email, name FROM users WHERE email = ?",
    email,
  );
  if (!user) throw new Error(`user not found: ${email}`);
  const rows = dbAll<{
    tenant_id: string;
    name: string;
    slug: string;
    role: TenantRole;
  }>(
    `SELECT m.tenant_id, t.name, t.slug, m.role
     FROM memberships m JOIN tenants t ON t.id = m.tenant_id
     WHERE m.user_id = ?`,
    user.id,
  );
  const memberships: MembershipInfo[] = rows.map((row) => ({
    tenantId: row.tenant_id,
    tenantName: row.name,
    tenantSlug: row.slug,
    role: row.role,
  }));
  const currentTenant = memberships.find((m) => m.tenantSlug === tenantSlug);
  if (!currentTenant) throw new Error(`tenant not found: ${tenantSlug}`);
  return {
    user,
    memberships,
    currentTenant,
    tokenHash: "test-token-hash",
  };
}

describe("shared task access", () => {
  it("shows only owner or explicitly shared tasks", () => {
    const viewer = sessionFor("viewer@acme.test", "acme");
    const dev = sessionFor("dev@acme.test", "acme");
    const viewerTasks = listAccessibleTasks(viewer);
    const devTasks = listAccessibleTasks(dev);
    expect(devTasks.length).toBeGreaterThanOrEqual(2);
    expect(viewerTasks.length).toBeGreaterThanOrEqual(1);
    expect(viewerTasks.every((task) => task.owner_id !== viewer.user.id)).toBe(true);
    expect(viewerTasks.every((task) => task.shared_to_me === 1)).toBe(true);
    expect(viewerTasks.some((task) => task.title.includes("核对基线检查状态"))).toBe(false);
  });

  it("revokes shares and access when a member is removed from the project", () => {
    const admin = sessionFor("admin@acme.test", "acme");
    const viewer = sessionFor("viewer@acme.test", "acme");
    const project = dbGet<{ id: string }>("SELECT id FROM projects WHERE name LIKE 'Calculator%' AND tenant_id = ?", admin.currentTenant.tenantId);
    if (!project) throw new Error("project not found");
    const viewerMember = dbGet<{ user_id: string; role: ProjectRole }>(
      "SELECT user_id, role FROM project_members WHERE project_id = ? AND user_id = ?",
      project.id,
      viewer.user.id,
    );
    expect(viewerMember?.role).toBe("viewer");
    const shared = listAccessibleTasks(viewer).find((task) => task.project_id === project.id);
    expect(shared).toBeTruthy();
    const detailBefore = getTaskDetail(shared!.id, viewer);
    expect(detailBefore).toBeTruthy();
    const artifactBefore = detailBefore?.artifacts[0];
    expect(artifactBefore).toBeTruthy();
    expect(getArtifactForSession(artifactBefore!.id, viewer)).toBeTruthy();

    removeProjectMember(admin, project.id, viewer.user.id);

    expect(getTaskDetail(shared!.id, viewer)).toBeNull();
    expect(getArtifactForSession(artifactBefore!.id, viewer)).toBeNull();
    expect(listAccessibleTasks(viewer).some((task) => task.id === shared!.id)).toBe(false);
  });
});
