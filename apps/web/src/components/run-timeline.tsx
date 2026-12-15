import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  FileText,
  Flag,
  FlaskConical,
  Package,
  Pencil,
  Play,
  Square,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type { RunEventRow } from "@/lib/types";
import { formatClock } from "@/lib/ui";

function iconFor(type: string, active: boolean): { Icon: LucideIcon; kind: string } {
  switch (type) {
    case "run_created":
      return { Icon: Circle, kind: active ? "active" : "neutral" };
    case "preparing":
      return { Icon: Package, kind: active ? "active" : "neutral" };
    case "running":
      return { Icon: Play, kind: active ? "active" : "neutral" };
    case "file_read":
      return { Icon: FileText, kind: active ? "active" : "neutral" };
    case "file_edit":
      return { Icon: Pencil, kind: active ? "active" : "neutral" };
    case "check_started":
      return { Icon: FlaskConical, kind: active ? "active" : "neutral" };
    case "check_passed":
      return { Icon: CheckCircle2, kind: "success" };
    case "check_failed":
      return { Icon: XCircle, kind: "danger" };
    case "completed":
      return { Icon: Flag, kind: "success" };
    case "failed":
      return { Icon: AlertTriangle, kind: "danger" };
    case "interrupted":
      return { Icon: Square, kind: "danger" };
    default:
      return { Icon: Circle, kind: "neutral" };
  }
}

export function RunTimeline({
  events,
  active,
}: {
  events: RunEventRow[];
  active: boolean;
}) {
  if (events.length === 0) {
    return (
      <p className="text-[13px] leading-6 text-muted">
        暂无运行事件。{active ? "运行开始后，这里会出现实时步骤。" : ""}
      </p>
    );
  }
  return (
    <ol className="space-y-4">
      {events.map((event, index) => {
        const { Icon, kind } = iconFor(event.type, active && index === events.length - 1);
        const isLast = index === events.length - 1;
        return (
          <li key={event.id} className="timeline-item">
            <span className="timeline-icon" data-kind={kind}>
              <Icon size={11} strokeWidth={2.3} />
            </span>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <p className="text-[13px] leading-6 text-ink-soft">{event.message}</p>
              <time className="font-mono text-[10.5px] text-muted">
                {formatClock(event.created_at)}
              </time>
            </div>
            {active && isLast ? (
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-info">
                <span className="pill-dot pulse-dot bg-info" />
                正在执行
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
