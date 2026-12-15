"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";

export function NewProjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true; data: { projectId: string } }
        | { ok: false; error?: string }
        | null;
      if (!response.ok || !data || !("ok" in data) || !data.ok) {
        throw new Error(
          (data && "error" in data && data.error) || "项目创建失败，请重试",
        );
      }
      router.push(`/projects/${data.data.projectId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "项目创建失败，请重试");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="card p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-forest-soft text-forest">
          <Sparkles size={16} />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            创建演示项目
          </h2>
          <p className="mt-1 text-[12px] leading-6 text-muted">
            新项目会绑定内置 Calculator 示例基线 v1 与平台检查模板 node-test；创建者自动成为项目管理者。
          </p>
        </div>
      </div>
      <div className="space-y-4">
        <div>
          <label htmlFor="project-name" className="field-label">
            项目名称
          </label>
          <input
            id="project-name"
            name="name"
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="input"
            placeholder="例如：结算服务示例项目"
          />
          <p className="field-help">不超过 80 个字符；建议包含团队或业务域。</p>
        </div>
        <div>
          <label htmlFor="project-description" className="field-label">
            项目说明 <span className="font-normal text-muted">（可选）</span>
          </label>
          <textarea
            id="project-description"
            name="description"
            maxLength={500}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="textarea"
            placeholder="这个项目要验证什么？例如：修复示例缺陷并让检查通过。"
          />
          <p className="field-help">不超过 500 个字符；项目成员均可见。</p>
        </div>
      </div>
      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-[11px] border border-[#f0c4bf] bg-danger-soft px-3 py-2 text-[12px] leading-5 text-danger"
        >
          {error}
        </div>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary">
          {busy ? (
            <>
              <Loader2 size={14} className="animate-spin" /> 创建中…
            </>
          ) : (
            <>
              创建项目 <ArrowRight size={14} />
            </>
          )}
        </button>
        <a href="/projects" className="btn btn-secondary">
          取消
        </a>
      </div>
    </form>
  );
}
