import Link from "next/link";
import {
  ArrowRight,
  FolderKanban,
  Plus,
  ShieldCheck,
} from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
import { requireSession } from "@/lib/auth";
import { PROJECT_ROLE_LABELS } from "@/lib/labels";
import { listProjects } from "@/lib/projects";
import { formatRelative } from "@/lib/ui";

export const metadata = { title: "项目" };
export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const session = await requireSession();
  const projects = listProjects(session);
  const isAdmin = session.currentTenant.role === "tenant_admin";

  return (
    <div className="fade-up">
      <PageHeader
        eyebrow="工作区"
        title="项目"
        description="每个项目绑定固定的内置基线、平台检查模板与成员角色。项目管理者与执行成员可以提交任务，只读成员只能查看显式共享的结果。"
        actions={
          isAdmin ? (
            <Link href="/projects/new" className="btn btn-primary">
              <Plus size={14} /> 新建项目
            </Link>
          ) : undefined
        }
      />

      {projects.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-forest-soft text-forest">
            <FolderKanban size={20} />
          </div>
          <h2 className="mt-4 text-[15px] font-semibold text-ink">
            还没有可见项目
          </h2>
          <p className="mt-1.5 max-w-md text-[12px] leading-6 text-muted">
            {isAdmin
              ? "创建一个演示项目，平台会自动绑定内置 Calculator 示例基线与 node-test 检查模板。"
              : "请联系租户管理员将你加入项目；加入后你才能看到项目与任务。"}
          </p>
          {isAdmin ? (
            <Link href="/projects/new" className="btn btn-primary mt-5">
              <Plus size={14} /> 新建项目
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="card group flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-[#c9d9d1]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-forest-soft text-forest">
                    <FolderKanban size={16} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-ink">
                      {project.name}
                    </h2>
                    <div className="mt-0.5 text-[10.5px] text-muted">
                      创建于 {formatRelative(project.created_at)}
                    </div>
                  </div>
                </div>
                <ArrowRight
                  size={15}
                  className="mt-1 shrink-0 text-line-strong transition-all group-hover:translate-x-0.5 group-hover:text-forest"
                />
              </div>
              <p className="mt-4 line-clamp-2 min-h-[42px] text-[12px] leading-6 text-muted">
                {project.description || "暂无项目说明"}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <StatusPill
                  label={
                    project.role
                      ? PROJECT_ROLE_LABELS[project.role]
                      : "租户管理员"
                  }
                  tone={project.role === "viewer" ? "neutral" : "forest"}
                />
                <StatusPill label={`基线 ${project.baseline_version}`} tone="neutral" />
                <StatusPill label="node-test" tone="neutral" />
              </div>
              <div className="mt-4 flex items-center gap-4 border-t border-line pt-3.5 text-[11px] text-muted">
                <span>
                  <strong className="font-semibold text-ink">{project.task_count}</strong>{" "}
                  个可见任务
                </span>
                <span>
                  <strong className="font-semibold text-ink">{project.member_count}</strong>{" "}
                  名成员
                </span>
                {project.active_count > 0 ? (
                  <span className="ml-auto inline-flex items-center gap-1 text-info">
                    <span className="pill-dot pulse-dot bg-info" />
                    {project.active_count} 进行中
                  </span>
                ) : null}
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-5 flex items-start gap-2 rounded-[13px] border border-line bg-white/60 px-3.5 py-3 text-[11px] leading-6 text-muted">
        <ShieldCheck size={14} className="mt-1 shrink-0 text-forest" />
        项目成员由租户管理员管理；项目管理者不会因身份自动看到其他成员的私有任务，只有任务所有者显式共享后才可查看。
      </div>
    </div>
  );
}
