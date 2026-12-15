import type { ProjectRole, TenantRole } from "./types";

export const DEMO_PASSWORD = "demo1234";

export interface DemoAccount {
  email: string;
  name: string;
  label: string;
  tenantSlug: "acme" | "beta";
  tenantName: string;
  tenantRole: TenantRole;
  projectRole: ProjectRole;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    email: "admin@acme.test",
    name: "林知远",
    label: "Acme 租户管理员 · 项目管理者",
    tenantSlug: "acme",
    tenantName: "Acme Labs",
    tenantRole: "tenant_admin",
    projectRole: "manager",
  },
  {
    email: "dev@acme.test",
    name: "周若溪",
    label: "Acme 执行成员",
    tenantSlug: "acme",
    tenantName: "Acme Labs",
    tenantRole: "member",
    projectRole: "executor",
  },
  {
    email: "viewer@acme.test",
    name: "顾明",
    label: "Acme 只读成员",
    tenantSlug: "acme",
    tenantName: "Acme Labs",
    tenantRole: "member",
    projectRole: "viewer",
  },
  {
    email: "admin@beta.test",
    name: "沈岚",
    label: "Beta 租户管理员 · 项目管理者",
    tenantSlug: "beta",
    tenantName: "Beta Studio",
    tenantRole: "tenant_admin",
    projectRole: "manager",
  },
  {
    email: "multi@demo.test",
    name: "许言",
    label: "多租户成员（Acme 执行 / Beta 只读）",
    tenantSlug: "acme",
    tenantName: "Acme Labs",
    tenantRole: "member",
    projectRole: "executor",
  },
];
