import Link from "next/link";
import { CheckCircle2, Inbox, Plus, Share2 } from "lucide-react";

import { AutoRefresh } from "@/components/auto-refresh";
import { PageHeader } from "@/components/page-header";
import { TaskCard } from "@/components/task-card";
import { requireSession } from "@/lib/auth";
import { isActiveRun } from "@/lib/labels";
import { listProjects } from "@/lib/projects";
import { listAccessibleTasks } from "@/lib/tasks";

export const metadata = { title: "任务" };
export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const session = await requireSession();
  const tasks = listAccessibleTasks(session);
  const projects = listProjects(session);
  const active = tasks.filter((task) => isActiveRun(task.run_status));
  const shared = tasks.filter((task) => task.shared_to_me);
  const pendingMine = tasks.filter(
    (task) =>
      task.owner_id === session.user.id &&
      task.run_status === "completed" &&
      task.acceptance_status === "pending",
  );
  const creatable = projects.find(
    (project) => project.role === "manager" || project.role === "executor",
  );

  return (
    <div className="fade-up">
      <AutoRefresh enabled={active.length > 0} intervalMs={1300} />
      <PageHeader
        eyebrow="交付"
        title="任务"
        description="这里只展示你作为所有者创建的任务，以及项目成员显式共享给你的任务。共享结果只读；接受、退回与实际采用仅由所有者操作。"
        actions={
          creatable ? (
            <Link
              href={`/projects/${creatable.id}/tasks/new`}
              className="btn btn-primary"
            >
              <Plus size={14} /> 新建任务
            </Link>
          ) : undefined
        }
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pill" data-tone="neutral">
              全部 {tasks.length}
            </span>
            <span className="pill" data-tone="info">
              进行中 {active.length}
            </span>
            <span className="pill" data-tone="forest">
              <Share2 size={10} /> 共享给我 {shared.length}
            </span>
            <span className="pill" data-tone="warning">
              待我复核 {pendingMine.length}
            </span>
          </div>
        }
      />

      {tasks.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-forest-soft text-forest">
            <Inbox size={20} />
          </div>
          <h2 className="mt-4 text-[15px] font-semibold text-ink">还没有可见任务</h2>
          <p className="mt-1.5 max-w-md text-[12px] leading-6 text-muted">
            {creatable
              ? "提交第一个示例任务，体验从描述目标到复核差异、检查结论与产物的完整流程。"
              : "当前没有共享给你的任务。任务所有者显式共享后，会出现在这里。"}
          </p>
          {creatable ? (
            <Link
              href={`/projects/${creatable.id}/tasks/new`}
              className="btn btn-primary mt-5"
            >
              <Plus size={14} /> 新建任务
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          {active.length > 0 ? (
            <div className="mb-4 flex items-center gap-2 rounded-[12px] border border-[#d5e0f7] bg-info-soft px-3.5 py-2.5 text-[11.5px] text-info">
              <span className="pill-dot pulse-dot bg-info" />
              {active.length} 个运行正在进行或排队；页面会自动刷新状态。
            </div>
          ) : null}
          <div className="space-y-2.5">
            {tasks.map((task) => (
              <TaskCard key={task.id} task={task} showProject />
            ))}
          </div>
          <p className="mt-5 flex items-center gap-1.5 text-[11px] text-muted">
            <CheckCircle2 size={12} className="text-forest" />
            任务按创建时间倒序排列；项目管理者与租户管理员不会自动看到你的私有任务。
          </p>
        </>
      )}
    </div>
  );
}
