import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { NewTaskForm } from "@/components/new-task-form";
import { PageHeader } from "@/components/page-header";
import { requireSession } from "@/lib/auth";
import { getProjectAccess, getProjectCheckTemplate } from "@/lib/projects";

export const metadata = { title: "新建任务" };
export const dynamic = "force-dynamic";

export default async function NewTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;
  const access = getProjectAccess(id, session);
  if (!access) notFound();
  if (access.role !== "manager" && access.role !== "executor") {
    redirect(`/projects/${id}`);
  }
  const template = getProjectCheckTemplate(id);

  return (
    <div className="fade-up">
      <Link
        href={`/projects/${id}`}
        className="mb-5 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted hover:text-ink"
      >
        <ArrowLeft size={13} /> 返回项目
      </Link>
      <PageHeader
        eyebrow="新任务"
        title="提交一个可复核的任务"
        description="描述要修复或验证的目标。平台会保存运行步骤、检查结论、代码差异与产物，由你复核后再决定是否接受。"
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pill" data-tone="neutral">
              项目 {access.project.name}
            </span>
            <span className="pill" data-tone="neutral">
              输入基线 {access.project.baseline_version}
            </span>
            <span className="pill" data-tone="forest">
              模板 {template?.name ?? "node-test"} v{template?.version ?? "1.0.0"}
            </span>
          </div>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
        <NewTaskForm
          projectId={access.project.id}
          projectName={access.project.name}
          baselineVersion={access.project.baseline_version}
          templateName={template?.name ?? "node-test"}
          templateVersion={template?.version ?? "1.0.0"}
        />
        <aside className="space-y-4">
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles size={14} className="text-forest" />
              <h2 className="text-[12.5px] font-bold text-ink">这次运行会发生什么</h2>
            </div>
            <ol className="space-y-3 text-[11.5px] leading-6 text-muted">
              <li className="flex gap-2.5">
                <span className="font-mono text-[10px] font-bold text-forest">01</span>
                <span>任务进入队列；全局最多 2 个、每租户最多 1 个运行同时执行。</span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono text-[10px] font-bold text-forest">02</span>
                <span>复制基线 v1 到独立工作副本；演示执行器执行修复或仅诊断。</span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono text-[10px] font-bold text-forest">03</span>
                <span>平台运行 node-test，记录退出码、输出与检查结论。</span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono text-[10px] font-bold text-forest">04</span>
                <span>生成 diff 与产物，登记为可复核结果；你可以接受、退回或登记采用。</span>
              </li>
            </ol>
          </div>
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck size={14} className="text-forest" />
              <h2 className="text-[12.5px] font-bold text-ink">边界提示</h2>
            </div>
            <ul className="space-y-2.5 text-[11.5px] leading-6 text-muted">
              <li className="flex gap-2">
                <CheckCircle2 size={13} className="mt-1 shrink-0 text-forest" />
                任务默认私有；不会被项目管理者或租户管理员自动看到。
              </li>
              <li className="flex gap-2">
                <CheckCircle2 size={13} className="mt-1 shrink-0 text-forest" />
                运行内没有自由 Shell、包安装、外网或审批入口；当前为模板-only。
              </li>
              <li className="flex gap-2">
                <FlaskConical size={13} className="mt-1 shrink-0 text-amber" />
                检查通过只表示平台观察到测试通过，不代表业务正确；请结合差异人工复核。
              </li>
              <li className="flex gap-2">
                <CheckCircle2 size={13} className="mt-1 shrink-0 text-forest" />
                当前是演示执行器，不调用 LLM、不使用真实沙箱；G1 后再接入 Pi。
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
