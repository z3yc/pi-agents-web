import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FlaskConical,
  FolderKanban,
  Inbox,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { AutoRefresh } from "@/components/auto-refresh";
import { StatusPill } from "@/components/status-pill";
import { TaskCard } from "@/components/task-card";
import { requireSession } from "@/lib/auth";
import {
  PROJECT_ROLE_LABELS,
  TENANT_ROLE_LABELS,
  isActiveRun,
} from "@/lib/labels";
import { listProjects } from "@/lib/projects";
import { listAccessibleTasks } from "@/lib/tasks";

export const metadata = { title: "工作台" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  const tasks = listAccessibleTasks(session);
  const projects = listProjects(session);
  const active = tasks.filter((task) => isActiveRun(task.run_status));
  const pendingMine = tasks.filter(
    (task) =>
      task.owner_id === session.user.id &&
      task.run_status === "completed" &&
      task.acceptance_status === "pending",
  );
  const acceptedMine = tasks.filter(
    (task) =>
      task.owner_id === session.user.id && task.acceptance_status === "accepted",
  );
  const checked = tasks.filter(
    (task) => task.run_status === "completed" && task.check_verdict,
  );
  const passed = checked.filter((task) => task.check_verdict === "passed");
  const passRate = checked.length
    ? Math.round((passed.length / checked.length) * 100)
    : null;
  const recent = tasks.slice(0, 5);
  const creatable = projects.find(
    (project) => project.role === "manager" || project.role === "executor",
  );
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Shanghai",
      hour: "numeric",
      hour12: false,
    }).format(now),
  );
  const greeting = hour < 6 ? "夜深了" : hour < 12 ? "上午好" : hour < 18 ? "下午好" : "晚上好";
  const dateLabel = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(now);

  return (
    <div className="fade-up">
      <AutoRefresh enabled={active.length > 0} intervalMs={1400} />

      <section className="mb-6 grid gap-4 lg:grid-cols-[1.42fr_0.78fr]">
        <div className="card-dark relative overflow-hidden p-7 md:p-9">
          <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full border border-white/[0.07]" />
          <div className="pointer-events-none absolute -bottom-36 right-10 h-64 w-64 rounded-full border border-white/[0.05]" />
          <div className="relative z-10 flex h-full flex-col">
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.15em] text-moss/80">
              <span className="h-1.5 w-1.5 rounded-full bg-moss" />
              工作台 · {dateLabel}
              <span className="rounded-full border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[9px] tracking-[0.1em] text-white/50">
                {session.currentTenant.tenantName}
              </span>
            </div>
            <h1 className="mt-4 text-[32px] font-semibold leading-[1.18] tracking-[-0.04em] text-[#fbf9f3] md:text-[42px]">
              {greeting}，{session.user.name}
            </h1>
            <p className="mt-3 max-w-xl text-[13.5px] leading-7 text-white/55">
              把任务交给智能体，把结果留在手里。每一次运行都会留下步骤、检查结论、代码差异与产物，
              等你复核后再决定是否接受与采用。
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              {creatable ? (
                <Link
                  href={`/projects/${creatable.id}/tasks/new`}
                  className="btn bg-moss text-forest-deep hover:bg-[#e7f1d8]"
                >
                  <Plus size={14} /> 新建任务
                </Link>
              ) : (
                <span className="rounded-[11px] border border-white/10 bg-white/[0.04] px-3 py-2 text-[11.5px] text-white/50">
                  你当前是只读成员，不能创建任务
                </span>
              )}
              <Link
                href="/projects"
                className="btn border-white/15 bg-white/[0.04] text-white/80 hover:bg-white/[0.09]"
              >
                查看项目 <ArrowRight size={14} />
              </Link>
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-[11px] text-white/40">
              <span className="inline-flex items-center gap-1.5">
                <FlaskConical size={12} /> 平台检查模板
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} /> 模板-only 能力边界
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={12} /> 检查结论由平台判定
              </span>
              <span className="ml-auto text-white/30">Web MVP · 演示执行器</span>
            </div>
          </div>
        </div>

        <div className="card flex flex-col p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="eyebrow mb-2">当前工作区</div>
              <h2 className="text-[18px] font-semibold tracking-[-0.025em] text-ink">
                {session.currentTenant.tenantName}
              </h2>
              <p className="mt-1 text-[11.5px] text-muted">
                {session.user.email}
              </p>
            </div>
            <StatusPill
              label={TENANT_ROLE_LABELS[session.currentTenant.role]}
              tone={session.currentTenant.role === "tenant_admin" ? "forest" : "neutral"}
            />
          </div>
          <div className="mt-5 space-y-3 border-t border-line pt-4">
            {[
              ["能力边界", "模板-only；无自由 Shell、包安装、外网与越界写入"],
              ["任务可见性", "默认私有；仅所有者与显式共享成员可见"],
              ["当前引擎", "演示执行器（内置修复 + node --test）；未接 LLM"],
              ["后续接入", "G1：Pi SDK、真实沙箱与模型网关"],
            ].map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-3">
                <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                  {label}
                </span>
                <span className="text-right text-[11.5px] leading-5 text-ink-soft">
                  {value}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-auto pt-5">
            <div className="flex items-start gap-2 rounded-[12px] border border-[#e9dcc8] bg-amber-soft/70 px-3 py-2.5 text-[11px] leading-5 text-[#7a4a14]">
              <Sparkles size={13} className="mt-0.5 shrink-0" />
              Web MVP：用于验证网页工作流与结果复核体验；不是生产安全边界，也不是试点验收版。
            </div>
          </div>
        </div>
      </section>

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link href="/tasks" className="stat-card-dark block transition-transform hover:-translate-y-0.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-white/50">
            <span>进行中 / 排队</span>
            <Clock3 size={14} className="text-moss" />
          </div>
          <div className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.04em] text-[#fbf9f3]">
            {active.length}
          </div>
          <div className="mt-2 text-[10.5px] text-white/40">全局 2 / 租户 1 并发</div>
        </Link>
        <Link href="/tasks" className="stat-card block transition-transform hover:-translate-y-0.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-muted">
            <span>待我复核</span>
            <CheckCircle2 size={14} className="text-amber" />
          </div>
          <div className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.04em] text-ink">
            {pendingMine.length}
          </div>
          <div className="mt-2 text-[10.5px] text-muted">运行完成但尚未接受或退回</div>
        </Link>
        <div className="stat-card">
          <div className="flex items-center justify-between text-[11px] font-medium text-muted">
            <span>我已接受</span>
            <CheckCircle2 size={14} className="text-forest" />
          </div>
          <div className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.04em] text-ink">
            {acceptedMine.length}
          </div>
          <div className="mt-2 text-[10.5px] text-muted">仅统计我作为所有者的任务</div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between text-[11px] font-medium text-muted">
            <span>检查通过率</span>
            <FlaskConical size={14} className="text-forest" />
          </div>
          <div className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.04em] text-ink">
            {passRate === null ? "—" : `${passRate}%`}
          </div>
          <div className="mt-2 text-[10.5px] text-muted">
            {checked.length === 0
              ? "暂无可统计的完成运行"
              : `基于 ${checked.length} 条可见的完成运行`}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.55fr_0.9fr]">
        <div className="min-w-0 space-y-6">
          {active.length > 0 ? (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <div className="eyebrow mb-1">实时</div>
                  <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
                    正在进行
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-info">
                  <span className="pill-dot pulse-dot bg-info" /> 每 1.4 秒自动刷新
                </span>
              </div>
              <div className="space-y-2.5">
                {active.slice(0, 3).map((task) => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <div className="eyebrow mb-1">最近</div>
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
                  最近任务
                </h2>
              </div>
              <Link
                href="/tasks"
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-forest hover:underline"
              >
                查看全部 <ArrowRight size={12} />
              </Link>
            </div>
            {recent.length === 0 ? (
              <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="grid h-11 w-11 place-items-center rounded-full bg-forest-soft text-forest">
                  <Inbox size={19} />
                </div>
                <h3 className="mt-4 text-[14px] font-semibold text-ink">
                  还没有任务
                </h3>
                <p className="mt-1 max-w-sm text-[12px] leading-6 text-muted">
                  {creatable
                    ? "从示例项目开始，提交一个修复任务，看看运行、检查与差异如何被记录。"
                    : "你当前是只读成员，项目成员或管理员共享给你的任务会出现在这里。"}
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
              <div className="space-y-2.5">
                {recent.map((task) => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-6">
          <section>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <div className="eyebrow mb-1">工作区</div>
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
                  项目
                </h2>
              </div>
              {session.currentTenant.role === "tenant_admin" ? (
                <Link
                  href="/projects/new"
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-forest hover:underline"
                >
                  <Plus size={12} /> 新建
                </Link>
              ) : null}
            </div>
            {projects.length === 0 ? (
              <div className="card px-5 py-8 text-center text-[12px] leading-6 text-muted">
                你还没有加入任何项目。请联系租户管理员添加项目成员。
              </div>
            ) : (
              <div className="space-y-2.5">
                {projects.slice(0, 3).map((project) => (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}`}
                    className="task-row group block !p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <FolderKanban size={14} className="shrink-0 text-forest" />
                          <h3 className="truncate text-[13px] font-semibold text-ink">
                            {project.name}
                          </h3>
                        </div>
                        <p className="mt-1.5 line-clamp-1 text-[11px] leading-5 text-muted">
                          {project.description || "暂无项目说明"}
                        </p>
                      </div>
                      <ArrowRight
                        size={14}
                        className="mt-1 shrink-0 text-line-strong transition-all group-hover:translate-x-0.5 group-hover:text-forest"
                      />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted">
                      <span className="rounded-full border border-line bg-paper px-1.5 py-0.5 font-semibold text-ink-soft">
                        {project.role ? PROJECT_ROLE_LABELS[project.role] : "租户管理员"}
                      </span>
                      <span>基线 {project.baseline_version}</span>
                      <span>{project.task_count} 个可见任务</span>
                      {project.active_count > 0 ? (
                        <span className="text-info">{project.active_count} 个进行中</span>
                      ) : null}
                    </div>
                  </Link>
                ))}
                {projects.length > 3 ? (
                  <Link
                    href="/projects"
                    className="block pt-1 text-center text-[11.5px] font-medium text-forest hover:underline"
                  >
                    查看全部 {projects.length} 个项目
                  </Link>
                ) : null}
              </div>
            )}
          </section>

          <section className="card p-5">
            <div className="mb-2 flex items-center gap-2">
              <ShieldCheck size={14} className="text-forest" />
              <h2 className="text-[12.5px] font-bold text-ink">怎么读结果</h2>
            </div>
            <ul className="space-y-2.5 text-[11.5px] leading-6 text-muted">
              <li className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-forest/60" />
                检查通过只表示“平台在指定环境观察到通过”，不等于代码正确。
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-forest/60" />
                接受/退回是对本次结果的判断；实际采用由任务所有者单独登记。
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-forest/60" />
                被共享成员只读；项目管理者不会因身份自动看到私有任务。
              </li>
            </ul>
            <div className="mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-[10.5px] text-muted">
              <Clock3 size={12} /> 所有运行都在一个工作区内按租户隔离
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
