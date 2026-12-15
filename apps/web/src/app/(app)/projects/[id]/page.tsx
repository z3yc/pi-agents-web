import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  FlaskConical,
  FolderGit2,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";

import { MemberManager } from "@/components/member-manager";
import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
import { TaskCard } from "@/components/task-card";
import { requireSession } from "@/lib/auth";
import { PROJECT_ROLE_LABELS } from "@/lib/labels";
import {
  getProjectAccess,
  getProjectCheckTemplate,
  listProjectMembers,
  listTenantUsers,
} from "@/lib/projects";
import { listAccessibleTasks } from "@/lib/tasks";

export const metadata = { title: "项目详情" };
export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;
  const access = getProjectAccess(id, session);
  if (!access) notFound();
  const { project, role, isTenantAdmin } = access;
  const canSeeTasks = role !== null;
  const canCreate = role === "manager" || role === "executor";
  const members = listProjectMembers(project.id);
  const template = getProjectCheckTemplate(project.id);
  const tasks = canSeeTasks ? listAccessibleTasks(session, project.id) : [];
  const tenantUsers = isTenantAdmin ? listTenantUsers(session.currentTenant.tenantId) : [];
  const memberIds = new Set(members.map((member) => member.user_id));
  const candidates = tenantUsers.filter((user) => !memberIds.has(user.id));

  return (
    <div className="fade-up">
      <Link
        href="/projects"
        className="mb-5 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted hover:text-ink"
      >
        <ArrowLeft size={13} /> 返回项目
      </Link>

      <PageHeader
        eyebrow="项目"
        title={project.name}
        description={project.description || "暂无项目说明"}
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusPill
              label={role ? PROJECT_ROLE_LABELS[role] : "租户管理员 · 未加入项目"}
              tone={role === "viewer" ? "neutral" : "forest"}
            />
            <StatusPill label={`基线 ${project.baseline_version}`} tone="neutral" />
            <StatusPill
              label={`检查模板 ${template?.name ?? "node-test"} v${template?.version ?? "1.0.0"}`}
              tone="neutral"
            />
            <StatusPill label={`${members.length} 名成员`} tone="neutral" />
          </div>
        }
        actions={
          <>
            {canCreate ? (
              <Link
                href={`/projects/${project.id}/tasks/new`}
                className="btn btn-primary"
              >
                <Plus size={14} /> 新建任务
              </Link>
            ) : null}
            <Link href="/tasks" className="btn btn-secondary">
              任务列表 <ArrowRight size={14} />
            </Link>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.45fr_0.75fr]">
        <div className="min-w-0 space-y-5">
          <section>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <div className="eyebrow mb-1">交付</div>
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
                  项目任务
                </h2>
              </div>
              {canSeeTasks ? (
                <span className="text-[11px] text-muted">{tasks.length} 个可见任务</span>
              ) : null}
            </div>
            {!canSeeTasks ? (
              <div className="card p-6 text-[12px] leading-6 text-muted">
                你尚未加入本项目。租户管理员可以查看项目元数据并管理成员，但任务内容仅项目成员可见；
                如需查看项目任务，请先将自己加入项目成员。
              </div>
            ) : tasks.length === 0 ? (
              <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="grid h-11 w-11 place-items-center rounded-full bg-forest-soft text-forest">
                  <FlaskConical size={19} />
                </div>
                <h3 className="mt-4 text-[14px] font-semibold text-ink">
                  这个项目还没有可见任务
                </h3>
                <p className="mt-1 max-w-sm text-[12px] leading-6 text-muted">
                  {canCreate
                    ? "提交第一个任务：演示执行器会修复示例缺陷、运行 node-test 并留下差异与证据。"
                    : "当前没有共享给你的任务；只有当任务所有者显式共享后，你才能看到。"}
                </p>
                {canCreate ? (
                  <Link
                    href={`/projects/${project.id}/tasks/new`}
                    className="btn btn-primary mt-5"
                  >
                    <Plus size={14} /> 新建任务
                  </Link>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2.5">
                {tasks.map((task) => (
                  <TaskCard key={task.id} task={task} showProject={false} />
                ))}
              </div>
            )}
          </section>

          <section className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck size={14} className="text-forest" />
              <h2 className="text-[12.5px] font-bold text-ink">执行策略与边界</h2>
            </div>
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {[
                ["能力范围", "模板-only：示例修复动作 + 平台检查模板"],
                ["代码执行", "Web MVP 为演示执行器；真实沙箱在 G1 接入"],
                ["检查判定", "平台执行 node-test；检查通过不等于代码正确"],
                ["任务可见性", "默认私有；所有者 + 显式共享成员可见"],
                ["验收与采用", "仅任务所有者可接受/退回/登记采用"],
                ["禁用能力", "自由 Shell、包安装、外网、越界写入（无对应入口）"],
              ].map(([label, value]) => (
                <div key={label} className="flex gap-2.5">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-forest/60" />
                  <div>
                    <span className="block text-[11px] font-semibold text-ink-soft">
                      {label}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-5 text-muted">
                      {value}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users size={14} className="text-forest" />
                <h2 className="text-[12.5px] font-bold text-ink">项目成员</h2>
              </div>
              <span className="text-[10.5px] text-muted">{members.length} 人</span>
            </div>
            <MemberManager
              projectId={project.id}
              members={members}
              candidates={candidates}
              canManage={isTenantAdmin}
            />
          </section>

          <section className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <FolderGit2 size={14} className="text-forest" />
              <h2 className="text-[12.5px] font-bold text-ink">基线信息</h2>
            </div>
            <dl className="space-y-2.5 text-[11.5px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">基线版本</dt>
                <dd className="font-mono text-[10.5px] text-ink">{project.baseline_version}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">示例项目</dt>
                <dd className="font-mono text-[10.5px] text-ink">{project.sample_key}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">检查模板</dt>
                <dd className="font-mono text-[10.5px] text-ink">
                  {template?.name ?? "node-test"} v{template?.version ?? "1.0.0"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">基线来源</dt>
                <dd className="text-right text-[10.5px] text-ink">内置演示样本</dd>
              </div>
            </dl>
            <p className="mt-3 border-t border-line pt-3 text-[10.5px] leading-5 text-muted">
              任务输入固定为项目当前基线；候选版本、基线提升与 Git 导入在后续阶段实现。
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
