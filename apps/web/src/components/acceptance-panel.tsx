"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  Check,
  Info,
  Loader2,
  RotateCcw,
  Save,
} from "lucide-react";

import { StatusPill, type PillTone } from "@/components/status-pill";
import {
  ACCEPTANCE_LABELS,
  ADOPTION_LABELS,
} from "@/lib/labels";
import type { AcceptanceStatus, AdoptionStatus } from "@/lib/types";
import type { RunStatus } from "@/lib/types";
import { formatDateTime } from "@/lib/ui";

const ACCEPT_TONE: Record<AcceptanceStatus, PillTone> = {
  pending: "warning",
  accepted: "success",
  returned: "danger",
};

export function AcceptancePanel({
  taskId,
  isOwner,
  canReview,
  runStatus,
  acceptanceStatus,
  returnReason,
  adoptionStatus,
  adoptionNote,
  acceptedAt,
}: {
  taskId: string;
  isOwner: boolean;
  canReview: boolean;
  runStatus: RunStatus | null;
  acceptanceStatus: AcceptanceStatus;
  returnReason: string | null;
  adoptionStatus: AdoptionStatus;
  adoptionNote: string | null;
  acceptedAt: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState(returnReason ?? "");
  const [adoption, setAdoption] = useState<AdoptionStatus>(adoptionStatus);
  const [note, setNote] = useState(adoptionNote ?? "");

  async function call(
    key: string,
    url: string,
    method: string,
    body: Record<string, unknown>,
  ) {
    if (busy) return false;
    setBusy(key);
    setError(null);
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true }
        | { ok: false; error?: string }
        | null;
      if (!response.ok || !data || !("ok" in data) || !data.ok) {
        throw new Error(
          (data && "error" in data && data.error) || "操作失败，请重试",
        );
      }
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败，请重试");
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function accept() {
    const ok = await call("accept", `/api/tasks/${taskId}/acceptance`, "PATCH", {
      status: "accepted",
    });
    if (ok) setReturning(false);
  }

  async function submitReturn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await call("return", `/api/tasks/${taskId}/acceptance`, "PATCH", {
      status: "returned",
      reason,
    });
    if (ok) setReturning(false);
  }

  async function saveAdoption(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await call("adoption", `/api/tasks/${taskId}/adoption`, "PATCH", {
      status: adoption,
      note,
    });
  }

  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-bold tracking-[-0.01em] text-ink">
          复核与采用
        </h2>
        <StatusPill
          label={ACCEPTANCE_LABELS[acceptanceStatus]}
          tone={ACCEPT_TONE[acceptanceStatus]}
        />
      </div>

      {!isOwner ? (
        <p className="flex items-start gap-2 text-[11.5px] leading-6 text-muted">
          <Info size={14} className="mt-1 shrink-0 text-muted" />
          只有任务所有者可以接受、退回或登记实际采用。你可以查看当前状态与退回原因。
        </p>
      ) : null}

      {isOwner && !canReview ? (
        <p className="flex items-start gap-2 rounded-[11px] border border-line bg-[#fbfaf6] px-3 py-2.5 text-[11.5px] leading-6 text-muted">
          <Info size={14} className="mt-1 shrink-0" />
          {runStatus === "failed" || runStatus === "interrupted"
            ? "运行已失败或中断，本次结果不能接受、退回或登记采用。"
            : "运行尚未完成。完成后可在这里接受或退回结果，并登记实际采用状态。"}
        </p>
      ) : null}

      {acceptanceStatus === "returned" && returnReason ? (
        <div className="mb-4 rounded-[11px] border border-[#f0c9c4] bg-danger-soft px-3 py-2.5">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-danger">
            退回原因
          </div>
          <p className="mt-1 text-[12px] leading-6 text-[#7a2a22]">{returnReason}</p>
        </div>
      ) : null}

      {acceptanceStatus === "accepted" && acceptedAt ? (
        <p className="mb-4 text-[11px] text-muted">
          接受于 {formatDateTime(acceptedAt)}
        </p>
      ) : null}

      {isOwner && canReview ? (
        <div className="mb-4 space-y-2.5">
          {!returning ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void accept()}
                disabled={Boolean(busy) || acceptanceStatus === "accepted"}
                className="btn btn-primary flex-1"
              >
                {busy === "accept" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Check size={14} />
                )}
                {acceptanceStatus === "accepted" ? "已接受" : "接受结果"}
              </button>
              <button
                type="button"
                onClick={() => setReturning(true)}
                disabled={Boolean(busy)}
                className="btn btn-secondary"
              >
                <RotateCcw size={13} /> 退回
              </button>
            </div>
          ) : (
            <form onSubmit={(event) => void submitReturn(event)} className="space-y-2">
              <label htmlFor="return-reason" className="field-label">
                退回原因
              </label>
              <textarea
                id="return-reason"
                required
                maxLength={1000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="textarea !min-h-[84px]"
                placeholder="说明缺少什么、哪里不符合预期，方便后续重试。"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={Boolean(busy)}
                  className="btn btn-danger"
                >
                  {busy === "return" ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <RotateCcw size={13} />
                  )}
                  确认退回
                </button>
                <button
                  type="button"
                  onClick={() => setReturning(false)}
                  className="btn btn-ghost"
                >
                  取消
                </button>
              </div>
            </form>
          )}
        </div>
      ) : null}

      <div className="border-t border-line pt-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-semibold text-ink-soft">实际采用</span>
          {!isOwner || !canReview ? (
            <StatusPill
              label={ADOPTION_LABELS[adoptionStatus]}
              tone={
                adoptionStatus === "adopted"
                  ? "success"
                  : adoptionStatus === "not_adopted"
                    ? "danger"
                    : adoptionStatus === "planned"
                      ? "info"
                      : "neutral"
              }
            />
          ) : null}
        </div>
        {isOwner && canReview ? (
          <form onSubmit={(event) => void saveAdoption(event)} className="space-y-2.5">
            <select
              aria-label="实际采用状态"
              value={adoption}
              onChange={(event) => setAdoption(event.target.value as AdoptionStatus)}
              className="select"
            >
              <option value="unknown">未确认</option>
              <option value="planned">计划采用</option>
              <option value="adopted">已采用</option>
              <option value="not_adopted">不采用</option>
            </select>
            <input
              aria-label="采用备注"
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="input"
              placeholder="备注（可选）：在哪里使用、为何不采用"
            />
            <button
              type="submit"
              disabled={Boolean(busy)}
              className="btn btn-secondary w-full"
            >
              {busy === "adoption" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={13} />
              )}
              保存采用状态
            </button>
          </form>
        ) : (
          <p className="text-[11px] leading-6 text-muted">
            {adoptionNote ||
              (adoptionStatus === "unknown"
                ? "任务所有者尚未登记实际采用情况。"
                : "任务所有者未填写采用备注。")}
          </p>
        )}
      </div>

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
