import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, FlaskConical, FolderKanban, ShieldCheck } from "lucide-react";

import { NewProjectForm } from "@/components/new-project-form";
import { PageHeader } from "@/components/page-header";
import { requireSession } from "@/lib/auth";

export const metadata = { title: "新建项目" };
export const dynamic = "force-dynamic";

export default async function NewProjectPage() {
  const session = await requireSession();
  if (session.currentTenant.role !== "tenant_admin") redirect("/projects");

  return (
    <div className="fade-up">
      <Link
        href="/projects"
        className="mb-5 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted hover:text-ink"
      >
        <ArrowLeft size={13} /> 返回项目
      </Link>
      <PageHeader
        eyebrow="项目设置"
        title="新建项目"
        description="MVP 阶段的项目使用内置 Calculator 示例基线与平台检查模板；Git 导入、自定义基线与真实沙箱将在后续阶段接入。"
      />
      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
        <NewProjectForm />
        <aside className="space-y-4">
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <FolderKanban size={14} className="text-forest" />
              <h2 className="text-[12.5px] font-bold text-ink">创建后会发生什么</h2>
            </div>
            <ul className="space-y-2.5 text-[11.5px] leading-6 text-muted">
              <li>项目基线固定为 v1（内置示例项目）。</li>
              <li>绑定平台检查模板 node-test v1.0.0（node --test）。</li>
              <li>创建者自动成为项目管理者；随后可添加执行成员/只读成员。</li>
              <li>项目内任务默认私有，只有任务所有者可分享给项目成员。</li>
            </ul>
          </div>
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck size={14} className="text-forest" />
              <h2 className="text-[12.5px] font-bold text-ink">MVP 限制</h2>
            </div>
            <ul className="space-y-2.5 text-[11.5px] leading-6 text-muted">
              <li>仅租户管理员可创建项目与调整项目成员。</li>
              <li>不支持 Git 导入、上传项目、删除项目或修改基线。</li>
              <li>新项目复用同一内置示例项目，不面向真实仓库。</li>
              <li>没有租户创建、用户邀请或 SSO；演示账号预置。</li>
            </ul>
          </div>
          <div className="flex items-start gap-2 rounded-[13px] border border-[#e9dcc8] bg-amber-soft/70 px-3.5 py-3 text-[11px] leading-6 text-[#7a4a14]">
            <FlaskConical size={14} className="mt-1 shrink-0" />
            这是 Web MVP 的项目配置入口，不是完整项目管理后台。
          </div>
        </aside>
      </div>
    </div>
  );
}
