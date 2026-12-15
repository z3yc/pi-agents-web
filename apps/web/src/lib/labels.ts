import type {
  AcceptanceStatus,
  AdoptionStatus,
  CheckVerdict,
  ProjectRole,
  RunStatus,
  TenantRole,
} from "./types";

export const RUN_STATUS_LABELS: Record<RunStatus, string> = {
  queued: "排队中",
  preparing: "准备中",
  running: "执行中",
  verifying: "检查中",
  completed: "已完成",
  failed: "执行失败",
  interrupted: "已中断",
};

export const RUN_STATUS_TONE: Record<RunStatus, string> = {
  queued: "neutral",
  preparing: "info",
  running: "info",
  verifying: "info",
  completed: "success",
  failed: "danger",
  interrupted: "warning",
};

export const CHECK_VERDICT_LABELS: Record<CheckVerdict, string> = {
  passed: "通过",
  failed: "未通过",
  not_run: "未运行",
  interrupted: "已中断",
  error: "检查错误",
};

export const CHECK_VERDICT_TONE: Record<CheckVerdict, string> = {
  passed: "success",
  failed: "danger",
  not_run: "neutral",
  interrupted: "warning",
  error: "danger",
};

export const ACCEPTANCE_LABELS: Record<AcceptanceStatus, string> = {
  pending: "待复核",
  accepted: "已接受",
  returned: "已退回",
};

export const ADOPTION_LABELS: Record<AdoptionStatus, string> = {
  unknown: "未确认",
  planned: "计划采用",
  adopted: "已采用",
  not_adopted: "不采用",
};

export const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  manager: "项目管理者",
  executor: "执行成员",
  viewer: "只读成员",
};

export const TENANT_ROLE_LABELS: Record<TenantRole, string> = {
  tenant_admin: "租户管理员",
  member: "成员",
};

export const SCENARIO_LABELS: Record<string, string> = {
  fix: "修复示例缺陷并检查",
  diagnose: "仅运行基线检查",
};

export function isActiveRun(status: RunStatus | null | undefined): boolean {
  return (
    status === "queued" ||
    status === "preparing" ||
    status === "running" ||
    status === "verifying"
  );
}
