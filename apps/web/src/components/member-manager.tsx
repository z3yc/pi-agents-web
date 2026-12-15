"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Trash2, UserPlus } from "lucide-react";

import {
  PROJECT_ROLE_LABELS,
  TENANT_ROLE_LABELS,
} from "@/lib/labels";
import type { ProjectRole, TenantRole } from "@/lib/types";
import { initials } from "@/lib/ui";

interface Member {
  user_id: string;
  name: string;
  email: string;
  role: ProjectRole;
}

interface Candidate {
  id: string;
  name: string;
  email: string;
  tenant_role: TenantRole;
}

export function MemberManager({
  projectId,
  members,
  candidates,
  canManage,
}: {
  projectId: string;
  members: Member[];
  candidates: Candidate[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [target, setTarget] = useState("");
  const [role, setRole] = useState<ProjectRole>("executor");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const managerCount = members.filter((member) => member.role === "manager").length;

  async function addMember() {
    if (!target || busy) return;
    setBusy("add");
    setError(null);
    try {
      const response = await fetch(`/api/projects/${projectId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: target, role }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true }
        | { ok: false; error?: string }
        | null;
      if (!response.ok || !data || !("ok" in data) || !data.ok) {
        throw new Error(
          (data && "error" in data && data.error) || "添加成员失败，请重试",
        );
      }
      setTarget("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "添加成员失败，请重试");
    } finally {
      setBusy(null);
    }
  }

  async function removeMember(userId: string) {
    if (busy) return;
    setBusy(userId);
    setError(null);
    try {
      const response = await fetch(
        `/api/projects/${projectId}/members/${userId}`,
        { method: "DELETE" },
      );
      const data = (await response.json().catch(() => null)) as
        | { ok: true }
        | { ok: false; error?: string }
        | null;
      if (!response.ok || !data || !("ok" in data) || !data.ok) {
        throw new Error(
          (data && "error" in data && data.error) || "移除成员失败，请重试",
        );
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "移除成员失败，请重试");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="space-y-2">
        {members.map((member) => {
          const lastManager = member.role === "manager" && managerCount <= 1;
          return (
            <div key={member.user_id} className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest-soft text-[10.5px] font-bold text-forest">
                {initials(member.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold text-ink">
                  {member.name}
                </span>
                <span className="block truncate text-[10.5px] text-muted">
                  {member.email}
                </span>
              </span>
              <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-semibold text-ink-soft">
                {PROJECT_ROLE_LABELS[member.role]}
              </span>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => void removeMember(member.user_id)}
                  disabled={Boolean(busy) || lastManager}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label={`移除 ${member.name}`}
                  title={lastManager ? "项目至少保留一名项目管理者" : "移除成员"}
                >
                  {busy === member.user_id ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Trash2 size={13} />
                  )}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      {canManage ? (
        <div className="mt-4 border-t border-line pt-4">
          {candidates.length > 0 ? (
            <div className="space-y-2">
              <select
                aria-label="选择租户成员"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                className="select !py-2 text-[12px]"
              >
                <option value="">选择租户成员</option>
                {candidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name} · {TENANT_ROLE_LABELS[candidate.tenant_role]}
                  </option>
                ))}
              </select>
              <select
                aria-label="项目角色"
                value={role}
                onChange={(event) => setRole(event.target.value as ProjectRole)}
                className="select !py-2 text-[12px]"
              >
                <option value="executor">执行成员</option>
                <option value="manager">项目管理者</option>
                <option value="viewer">只读成员</option>
              </select>
              <button
                type="button"
                onClick={() => void addMember()}
                disabled={!target || Boolean(busy)}
                className="btn btn-secondary w-full"
              >
                {busy === "add" ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <UserPlus size={13} />
                )}
                添加
              </button>
            </div>
          ) : (
            <p className="text-[11px] leading-6 text-muted">
              租户内所有成员均已加入该项目。新用户邀请暂未开放。
            </p>
          )}
          <p className="mt-2 text-[10.5px] leading-5 text-muted">
            租户管理员可添加/移除项目成员。被移出项目的成员会同时失去该项目内此前共享给 TA 的任务访问。
          </p>
        </div>
      ) : (
        <p className="mt-4 border-t border-line pt-4 text-[10.5px] leading-5 text-muted">
          仅租户管理员可以管理项目成员。
        </p>
      )}
      {error ? (
        <div
          role="alert"
          className="mt-3 rounded-[10px] border border-[#f0c4bf] bg-danger-soft px-3 py-2 text-[11.5px] leading-5 text-danger"
        >
          {error}
        </div>
      ) : null}
    </div>
  );
}
