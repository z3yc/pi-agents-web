"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Sparkles,
} from "lucide-react";

import type { Scenario } from "@/lib/types";

export function NewTaskForm({
  projectId,
  projectName,
  baselineVersion,
  templateName,
  templateVersion,
}: {
  projectId: string;
  projectName: string;
  baselineVersion: string;
  templateName: string;
  templateVersion: string;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [scenario, setScenario] = useState<Scenario>("fix");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, goal, scenario }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true; data: { taskId: string } }
        | { ok: false; error?: string }
        | null;
      if (!response.ok || !data || !("ok" in data) || !data.ok) {
        throw new Error(
          (data && "error" in data && data.error) || "任务提交失败，请重试",
        );
      }
      router.push(`/tasks/${data.data.taskId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "任务提交失败，请重试");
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
            描述任务
          </h2>
          <p className="mt-1 text-[12px] leading-6 text-muted">
            项目：{projectName}。提交后运行会进入队列，执行过程、检查与差异都会记录在任务页。
          </p>
        </div>
      </div>
      <div className="space-y-4">
        <div>
          <label htmlFor="task-title" className="field-label">
            任务标题
          </label>
          <input
            id="task-title"
            name="title"
            required
            maxLength={120}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="input"
            placeholder="例如：修复 calculator 的加法错误"
          />
          <p className="field-help">
            用一句话说明要交付的结果；不超过 120 个字符。
          </p>
        </div>
        <div>
          <label htmlFor="task-goal" className="field-label">
            任务目标
          </label>
          <textarea
            id="task-goal"
            name="goal"
            required
            maxLength={4000}
            value={goal}
            onChange={(event) => setGoal(event.target.value)}
            className="textarea"
            placeholder="描述要修复什么、验证什么，以及完成的判断标准。"
          />
          <p className="field-help">
            不超过 4000 个字符。模型提示与框架细节会被视为不可信输入；检查结论由平台判定。
          </p>
        </div>

        <fieldset>
          <legend className="field-label">演示执行器动作</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label
              className={
                scenario === "fix"
                  ? "flex cursor-pointer items-start gap-2.5 rounded-[13px] border border-forest bg-forest-soft/60 p-3"
                  : "flex cursor-pointer items-start gap-2.5 rounded-[13px] border border-line bg-[#fdfcf9] p-3 hover:border-line-strong"
              }
            >
              <input
                type="radio"
                name="scenario"
                value="fix"
                checked={scenario === "fix"}
                onChange={() => setScenario("fix")}
                className="mt-0.5 accent-[var(--color-forest)]"
              />
              <span>
                <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                  <CheckCircle2 size={13} className="text-forest" /> 修复并检查
                </span>
                <span className="mt-1 block text-[11px] leading-5 text-muted">
                  修复示例 `add` 函数，运行 `node-test`；预期检查通过。
                </span>
              </span>
            </label>
            <label
              className={
                scenario === "diagnose"
                  ? "flex cursor-pointer items-start gap-2.5 rounded-[13px] border border-forest bg-forest-soft/60 p-3"
                  : "flex cursor-pointer items-start gap-2.5 rounded-[13px] border border-line bg-[#fdfcf9] p-3 hover:border-line-strong"
              }
            >
              <input
                type="radio"
                name="scenario"
                value="diagnose"
                checked={scenario === "diagnose"}
                onChange={() => setScenario("diagnose")}
                className="mt-0.5 accent-[var(--color-forest)]"
              />
              <span>
                <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                  <FlaskConical size={13} className="text-amber" /> 仅基线检查
                </span>
                <span className="mt-1 block text-[11px] leading-5 text-muted">
                  不修改代码，只运行检查；当前示例基线预期检查未通过。
                </span>
              </span>
            </label>
          </div>
        </fieldset>
      </div>

      <div className="mt-5 rounded-[13px] border border-line bg-[#fbfaf6] px-3.5 py-3 text-[11.5px] leading-6 text-muted">
        <span className="font-semibold text-ink-soft">Web MVP 说明：</span>
        当前执行器是确定性的演示 runner：复制内置示例基线{" "}
        <span className="font-mono text-[10.5px]">{baselineVersion}</span>，按动作执行脚本化修复或仅诊断，并真实运行检查模板{" "}
        <span className="font-mono text-[10.5px]">
          {templateName} v{templateVersion}
        </span>
        。不调用 LLM、不使用真实沙箱；G1/G2 将替换为 Pi 运行器与隔离执行。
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
              <Loader2 size={14} className="animate-spin" /> 提交中…
            </>
          ) : (
            <>
              提交任务 <ArrowRight size={14} />
            </>
          )}
        </button>
        <a href={`/projects/${projectId}`} className="btn btn-secondary">
          取消
        </a>
      </div>
    </form>
  );
}
