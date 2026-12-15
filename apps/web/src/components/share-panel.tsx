"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Info, Loader2, Share2, UserPlus, X } from "lucide-react";

import { PROJECT_ROLE_LABELS } from "@/lib/labels";
import type { ProjectRole } from "@/lib/types";
import { initials } from "@/lib/ui";

interface ShareMember {
  user_id: string;
  name: string;
  email: string;
  role: ProjectRole;
}

interface ShareRow {
  user_id: string;
  name: string;
  email: string;
}

export function SharePanel({
  taskId,
  isOwner,
  ownerId,
  members,
  shares,
}: {
  taskId: string;
  isOwner: boolean;
  ownerId: string;
  members: ShareMember[];
  shares: ShareRow[];
}) {
  const router = useRouter();
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sharedUserIds = new Set(shares.map((share) => share.user_id));
  const available = members.filter(
    (member) => member.user_id !== ownerId && !sharedUserIds.has(member.user_id),
  );

  async function addShare() {
    if (!target || busy) return;
    setBusy("add");
    setError(null);
    try {
      const response = await fetch(`/api/tasks/${taskId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: target }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true }
        | { ok: false; error?: string }
        | null;
      if (!response.ok || !data || !("ok" in data) || !data.ok) {
        throw new Error(
          (data && "error" in data && data.error) || "共享失败，请重试",
        );
      }
      setTarget("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "共享失败，请重试");
    } finally {
      setBusy(null);
    }
  }

  async function removeShare(userId: string) {
    if (busy) return;
    setBusy(userId);
    setError(null);
    try {
      const response = await fetch(`/api/tasks/${taskId}/shares/${userId}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true }
        | { ok: false; error?: string }
        | null;
      if (!response.ok || !data || !("ok" in data) || !data.ok) {
        throw new Error(
          (data && "error" in data && data.error) || "取消共享失败，请重试",
        );
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "取消共享失败，请重试");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center gap-2">
        <Share2 size={14} className="text-forest" />
        <h2 className="text-[13px] font-bold tracking-[-0.01em] text-ink">共享</h2>
      </div>
      {!isOwner ? (
        <p className="flex items-start gap-2 text-[11.5px] leading-6 text-muted">
          <Info size={14} className="mt-1 shrink-0" />
          此任务由所有者显式共享给你，仅供查看；共享管理仅任务所有者可用。
        </p>
      ) : (
        <>
          <p className="text-[11px] leading-6 text-muted">
            共享粒度：整条任务与全部结果，仅项目成员可被选择；对方只读，不能接受/退回。被移出项目后共享自动失效。
          </p>
          <div className="mt-3 space-y-2">
            {shares.length === 0 ? (
              <p className="rounded-[11px] border border-line bg-[#fbfaf6] px-3 py-2.5 text-[11.5px] text-muted">
                尚未共享给其他成员。
              </p>
            ) : (
              shares.map((share) => (
                <div
                  key={share.user_id}
                  className="flex items-center gap-2 rounded-[11px] border border-line bg-[#fdfcf9] px-2.5 py-2"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest-soft text-[10px] font-bold text-forest">
                    {initials(share.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-medium text-ink">
                      {share.name}
                    </span>
                    <span className="block truncate font-mono text-[10px] text-muted">
                      {share.email}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeShare(share.user_id)}
                    disabled={Boolean(busy)}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                    aria-label={`取消共享给 ${share.name}`}
                  >
                    {busy === share.user_id ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <X size={13} />
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
          {available.length > 0 ? (
            <div className="mt-3 flex gap-2">
              <select
                aria-label="选择共享成员"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                className="select !py-2 text-[12px]"
              >
                <option value="">选择项目成员</option>
                {available.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.name} · {PROJECT_ROLE_LABELS[member.role]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void addShare()}
                disabled={!target || Boolean(busy)}
                className="btn btn-secondary shrink-0"
              >
                {busy === "add" ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <UserPlus size={13} />
                )}
                共享
              </button>
            </div>
          ) : (
            <p className="mt-3 text-[11px] text-muted">
              项目内可共享成员均已获得访问权限。
            </p>
          )}
        </>
      )}
      {error ? (
        <div
          role="alert"
          className="mt-3 rounded-[10px] border border-[#f0c4bf] bg-danger-soft px-3 py-2 text-[11.5px] leading-5 text-danger"
        >
          {error}
        </div>
      ) : null}
    </section>
  );
}
