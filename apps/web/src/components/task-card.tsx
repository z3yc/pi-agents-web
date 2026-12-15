import Link from "next/link";
import { ArrowUpRight, GitCommitHorizontal, Share2 } from "lucide-react";

import {
  ACCEPTANCE_LABELS,
  CHECK_VERDICT_LABELS,
  CHECK_VERDICT_TONE,
  RUN_STATUS_LABELS,
  RUN_STATUS_TONE,
} from "@/lib/labels";
import type { PillTone } from "@/components/status-pill";
import { StatusPill } from "@/components/status-pill";
import type { TaskListItem } from "@/lib/types";
import { formatRelative, truncate } from "@/lib/ui";

export function TaskCard({
  task,
  showProject = true,
}: {
  task: TaskListItem;
  showProject?: boolean;
}) {
  const runTone = task.run_status ? RUN_STATUS_TONE[task.run_status] : "neutral";
  const runLabel = task.run_status ? RUN_STATUS_LABELS[task.run_status] : "未开始";
  const checkTone = task.check_verdict
    ? (CHECK_VERDICT_TONE[task.check_verdict] as PillTone)
    : "neutral";
  const pendingReview =
    task.run_status === "completed" && task.acceptance_status === "pending";
  return (
    <Link href={`/tasks/${task.id}`} className="task-row group block">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[14.5px] font-semibold leading-6 tracking-[-0.01em] text-ink">
              {task.title}
            </h3>
            {task.shared_to_me ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-forest-soft px-2 py-0.5 text-[10px] font-bold text-forest">
                <Share2 size={10} /> 共享给我
              </span>
            ) : null}
          </div>
          <p className="mt-1 line-clamp-1 text-[12.5px] leading-5 text-muted">
            {truncate(task.run_summary ?? task.goal, 110)}
          </p>
        </div>
        <ArrowUpRight
          size={16}
          className="mt-1 shrink-0 text-line-strong transition-colors group-hover:text-forest"
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
          {showProject ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-soft">
              <GitCommitHorizontal size={12} className="text-muted" />
              {task.project_name}
            </span>
          ) : null}
          <span>所有者 {task.owner_name}</span>
          <span>{formatRelative(task.created_at)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill
            label={runLabel}
            tone={runTone as PillTone}
            dot
            pulse={
              task.run_status === "running" ||
              task.run_status === "preparing" ||
              task.run_status === "verifying"
            }
          />
          {task.check_verdict ? (
            <StatusPill
              label={`检查${CHECK_VERDICT_LABELS[task.check_verdict]}`}
              tone={checkTone}
            />
          ) : null}
          {pendingReview ? (
            <StatusPill label="待复核" tone="warning" />
          ) : task.acceptance_status !== "pending" ? (
            <StatusPill
              label={ACCEPTANCE_LABELS[task.acceptance_status]}
              tone={task.acceptance_status === "accepted" ? "success" : "warning"}
            />
          ) : null}
        </div>
      </div>
    </Link>
  );
}
