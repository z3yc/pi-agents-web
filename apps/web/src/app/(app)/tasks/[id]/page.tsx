import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Download,
  FileDiff,
  FileText,
  FlaskConical,
  Info,
  Layers,
  ShieldCheck,
  Sparkles,
  Terminal,
  User,
  XCircle,
} from "lucide-react";

import { AcceptancePanel } from "@/components/acceptance-panel";
import { AutoRefresh } from "@/components/auto-refresh";
import { DiffView } from "@/components/diff-view";
import { PageHeader } from "@/components/page-header";
import { RunTimeline } from "@/components/run-timeline";
import { SharePanel } from "@/components/share-panel";
import { StatusPill, type PillTone } from "@/components/status-pill";
import { requireSession } from "@/lib/auth";
import {
  ACCEPTANCE_LABELS,
  ADOPTION_LABELS,
  CHECK_VERDICT_LABELS,
  CHECK_VERDICT_TONE,
  RUN_STATUS_LABELS,
  RUN_STATUS_TONE,
  SCENARIO_LABELS,
  isActiveRun,
} from "@/lib/labels";
import { getDataDir } from "@/lib/paths";
import { getProjectCheckTemplate } from "@/lib/projects";
import { getTaskDetail } from "@/lib/tasks";
import {
  formatBytes,
  formatDateTime,
  formatRelative,
  parseJsonSafe,
  shortId,
  summarizePatch,
} from "@/lib/ui";

export const metadata = { title: "任务详情" };
export const dynamic = "force-dynamic";

function readTextArtifact(relPath: string): string {
  try {
    const dataDir = path.resolve(getDataDir());
    const filePath = path.resolve(dataDir, relPath);
    if (!filePath.startsWith(dataDir + path.sep)) return "";
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
}

export default async function TaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;
  const detail = getTaskDetail(id, session);
  if (!detail) notFound();
  const { task, project, owner, run, events, checks, artifacts, shares, members } =
    detail;
  const template = getProjectCheckTemplate(project.id);
  const active = isActiveRun(run?.status);
  const canReview = detail.isOwner && run?.status === "completed";
  const diffArtifact = artifacts.find((artifact) => artifact.kind === "diff");
  const patch = diffArtifact ? readTextArtifact(diffArtifact.rel_path) : "";
  const diffSummary = summarizePatch(patch);
  const runTone = run ? (RUN_STATUS_TONE[run.status] as PillTone) : "neutral";
  const runLabel = run ? RUN_STATUS_LABELS[run.status] : "未开始";
  const firstCheck = checks[0];
  const acceptanceTone: PillTone =
    task.acceptance_status === "accepted"
      ? "success"
      : task.acceptance_status === "returned"
        ? "danger"
        : "warning";

  return (
    <div className="fade-up">
      <AutoRefresh enabled={Boolean(active)} intervalMs={900} />

      <div className="mb-5 flex flex-wrap items-center gap-2 text-[11.5px]">
        <Link
          href={`/projects/${project.id}`}
          className="inline-flex items-center gap-1.5 font-medium text-muted hover:text-ink"
        >
          <ArrowLeft size={13} /> {project.name}
        </Link>
        <span className="text-line-strong">/</span>
        <span className="text-muted">任务</span>
        <span className="text-line-strong">/</span>
        <span className="font-mono text-[10.5px] text-muted">{shortId(task.id)}</span>
      </div>

      <PageHeader
        eyebrow={`任务 · ${SCENARIO_LABELS[task.scenario] ?? task.scenario}`}
        title={task.title}
        description={
          <span className="whitespace-pre-wrap text-[13px] leading-7 text-muted">
            {task.goal}
          </span>
        }
        meta={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-forest-soft text-[9px] font-bold text-forest">
                {owner.name.slice(0, 2)}
              </span>
              <span className="text-ink-soft">{owner.name}</span>
              <span className="text-muted">所有者</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 size={12} /> 创建于 {formatDateTime(task.created_at)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Layers size={12} /> 输入基线 {task.input_version}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FlaskConical size={12} /> {template?.name ?? "node-test"} v
              {template?.version ?? "1.0.0"}
            </span>
            {detail.sharedToMe ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-forest-soft px-2 py-0.5 text-[10px] font-bold text-forest">
                共享给我 · 只读
              </span>
            ) : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusPill
              label={runLabel}
              tone={runTone}
              dot
              pulse={
                run?.status === "running" ||
                run?.status === "preparing" ||
                run?.status === "verifying"
              }
            />
            {firstCheck ? (
              <StatusPill
                label={`检查${CHECK_VERDICT_LABELS[firstCheck.verdict]}`}
                tone={CHECK_VERDICT_TONE[firstCheck.verdict] as PillTone}
              />
            ) : null}
            {run?.status === "completed" ? (
              <StatusPill
                label={ACCEPTANCE_LABELS[task.acceptance_status]}
                tone={acceptanceTone}
              />
            ) : run?.status === "failed" || run?.status === "interrupted" ? (
              <StatusPill label="不可复核" tone="neutral" />
            ) : null}
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.48fr_0.72fr]">
        <div className="min-w-0 space-y-5">
          <section className="card p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="eyebrow mb-2">执行摘要</div>
                <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-ink">
                  {active
                    ? "正在执行，结果尚未登记"
                    : run?.status === "completed"
                      ? firstCheck?.verdict === "passed"
                        ? "执行完成 · 检查通过"
                        : firstCheck?.verdict === "failed"
                          ? "执行完成 · 检查未通过"
                          : "执行完成"
                      : run?.status === "failed"
                        ? "执行失败"
                        : run?.status === "interrupted"
                          ? "运行已中断"
                          : "运行尚未开始"}
                </h2>
              </div>
              {active ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d5e0f7] bg-info-soft px-2.5 py-1 text-[10.5px] font-medium text-info">
                  <span className="pill-dot pulse-dot bg-info" /> 自动刷新中
                </span>
              ) : null}
            </div>
            <p className="mt-3 text-[12.5px] leading-7 text-ink-soft">
              {run?.summary ??
                (active
                  ? "运行已进入队列或正在准备环境；步骤与结果会在完成后出现在这里。"
                  : "本次运行没有摘要。")}
            </p>
            {run?.error_reason ? (
              <div className="mt-3 flex items-start gap-2 rounded-[11px] border border-[#f0c9c4] bg-danger-soft px-3 py-2.5 text-[11.5px] leading-5 text-danger">
                <XCircle size={14} className="mt-0.5 shrink-0" />
                结束原因：{run.error_reason}
              </div>
            ) : null}
            <div className="mt-4 grid gap-2.5 border-t border-line pt-4 text-[10.5px] text-muted sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <div className="uppercase tracking-[0.08em] text-muted/80">运行 ID</div>
                <div className="mt-0.5 font-mono text-[10px] text-ink-soft">
                  {run ? shortId(run.id) : "—"}
                </div>
              </div>
              <div>
                <div className="uppercase tracking-[0.08em] text-muted/80">引擎</div>
                <div className="mt-0.5 text-ink-soft">演示执行器 · demo</div>
              </div>
              <div>
                <div className="uppercase tracking-[0.08em] text-muted/80">开始</div>
                <div className="mt-0.5 text-ink-soft">
                  {formatDateTime(run?.started_at)}
                </div>
              </div>
              <div>
                <div className="uppercase tracking-[0.08em] text-muted/80">结束</div>
                <div className="mt-0.5 text-ink-soft">
                  {formatDateTime(run?.finished_at)}
                </div>
              </div>
            </div>
            {run?.status === "completed" ? (
              <div className="mt-4 flex items-start gap-2 rounded-[11px] border border-line bg-[#fbfaf6] px-3 py-2.5 text-[11px] leading-5 text-muted">
                <Info size={13} className="mt-0.5 shrink-0" />
                检查通过只表示“平台在指定环境观察到通过”，不等于代码正确。请结合差异、检查输出与产物做人工复核。
              </div>
            ) : null}
          </section>

          <section className="card p-5 md:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <div className="eyebrow mb-1">过程</div>
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
                  运行时间线
                </h2>
              </div>
              <span className="text-[10.5px] text-muted">{events.length} 个事件</span>
            </div>
            <RunTimeline events={events} active={Boolean(active)} />
          </section>

          <section className="card p-5 md:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="eyebrow mb-1">证据</div>
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
                  代码差异
                </h2>
              </div>
              {patch ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="pill" data-tone="neutral">
                    {diffSummary.files.length} 个文件
                  </span>
                  <span className="pill" data-tone="success">
                    +{diffSummary.additions}
                  </span>
                  <span className="pill" data-tone="danger">
                    -{diffSummary.deletions}
                  </span>
                </div>
              ) : null}
            </div>
            {patch ? (
              <>
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {diffSummary.files.map((file) => (
                    <span
                      key={file}
                      className="rounded-md border border-line bg-paper px-2 py-0.5 font-mono text-[10px] text-ink-soft"
                    >
                      {file}
                    </span>
                  ))}
                </div>
                <DiffView patch={patch} />
                <p className="mt-2.5 text-[10.5px] leading-5 text-muted">
                  差异基于基线 {task.input_version} 与本次运行工作副本计算；完整补丁可在产物中下载。Web MVP 尚未实现宿主侧冻结快照。
                </p>
              </>
            ) : active ? (
              <div className="flex items-center gap-2 rounded-[12px] border border-dashed border-line bg-[#fbfaf6] px-4 py-6 text-[12px] text-muted">
                <FileDiff size={15} className="text-muted" />
                运行完成后会在这里显示代码差异。
              </div>
            ) : task.scenario === "diagnose" ? (
              <div className="flex items-center gap-2 rounded-[12px] border border-dashed border-line bg-[#fbfaf6] px-4 py-6 text-[12px] text-muted">
                <FileDiff size={15} className="text-muted" />
                本次为“仅运行基线检查”，没有修改代码，因此没有代码差异。
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-[12px] border border-dashed border-line bg-[#fbfaf6] px-4 py-6 text-[12px] text-muted">
                <FileDiff size={15} className="text-muted" />
                本次运行没有产生代码差异。
              </div>
            )}
          </section>

          <section className="card p-5 md:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <div className="eyebrow mb-1">判定</div>
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
                  平台检查
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[10.5px] text-muted">
                <FlaskConical size={12} /> {checks.length} 项检查
              </span>
            </div>
            {checks.length === 0 ? (
              <div className="flex items-center gap-2 rounded-[12px] border border-dashed border-line bg-[#fbfaf6] px-4 py-6 text-[12px] text-muted">
                <Clock3 size={15} />
                {active
                  ? "检查尚未完成；运行结束后会显示平台判定。"
                  : "本次运行没有检查记录。"}
              </div>
            ) : (
              <div className="space-y-3">
                {checks.map((check) => {
                  const args = parseJsonSafe<string[]>(check.args_json, []);
                  return (
                    <div
                      key={check.id}
                      className="rounded-[14px] border border-line bg-[#fdfcf9] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[13px] font-semibold text-ink">
                              {check.template_name}
                            </h3>
                            <span className="font-mono text-[10px] text-muted">
                              v{check.template_version}
                            </span>
                            <StatusPill
                              label={CHECK_VERDICT_LABELS[check.verdict]}
                              tone={CHECK_VERDICT_TONE[check.verdict] as PillTone}
                            />
                          </div>
                          <div className="mt-2 flex items-center gap-2 font-mono text-[10.5px] text-ink-soft">
                            <Terminal size={12} className="text-muted" />
                            {check.command} {args.join(" ")}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-muted">
                          <span className="pill" data-tone="neutral">
                            退出码 {check.exit_code ?? "—"}
                          </span>
                          <span className="pill" data-tone="neutral">
                            {check.duration_ms ?? "—"} ms
                          </span>
                        </div>
                      </div>
                      {check.stdout || check.stderr ? (
                        <details className="group mt-3">
                          <summary className="cursor-pointer select-none text-[11px] font-semibold text-forest hover:underline">
                            查看检查输出
                          </summary>
                          <div className="mt-2 space-y-2">
                            {check.stdout ? (
                              <div>
                                <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                                  stdout
                                </div>
                                <pre className="max-h-[280px] overflow-auto rounded-[10px] border border-line bg-white p-3 font-mono text-[10.5px] leading-[1.7] text-ink-soft">
                                  {check.stdout}
                                </pre>
                              </div>
                            ) : null}
                            {check.stderr ? (
                              <div>
                                <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                                  stderr
                                </div>
                                <pre className="max-h-[280px] overflow-auto rounded-[10px] border border-[#f0c9c4] bg-[#fff8f7] p-3 font-mono text-[10.5px] leading-[1.7] text-[#7a2a22]">
                                  {check.stderr}
                                </pre>
                              </div>
                            ) : null}
                          </div>
                        </details>
                      ) : null}
                    </div>
                  );
                })}
                <p className="text-[10.5px] leading-5 text-muted">
                  检查判定由平台执行器记录：退出码 0 且无执行错误记为 passed；非 0 退出记为 failed。项目测试代码可能伪造通过，需人工复核。
                </p>
              </div>
            )}
          </section>

          <section className="card p-5 md:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <div className="eyebrow mb-1">留存</div>
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
                  产物
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[10.5px] text-muted">
                <Layers size={12} /> {artifacts.length} 个文件
              </span>
            </div>
            {artifacts.length === 0 ? (
              <div className="flex items-center gap-2 rounded-[12px] border border-dashed border-line bg-[#fbfaf6] px-4 py-6 text-[12px] text-muted">
                <FileText size={15} />
                {active ? "运行完成后会生成差异与检查输出产物。" : "本次运行没有产物。"}
              </div>
            ) : (
              <div className="space-y-2">
                {artifacts.map((artifact) => (
                  <a
                    key={artifact.id}
                    href={`/api/artifacts/${artifact.id}/download`}
                    className="group flex items-center gap-3 rounded-[12px] border border-line bg-[#fdfcf9] px-3.5 py-3 transition-colors hover:border-[#c9d9d1] hover:bg-white"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-forest-soft text-forest">
                      {artifact.kind === "diff" ? (
                        <FileDiff size={15} />
                      ) : (
                        <FileText size={15} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-semibold text-ink">
                        {artifact.name}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] text-muted">
                        {artifact.kind === "diff" ? "unified diff" : "check output"} ·{" "}
                        {formatBytes(artifact.size_bytes)} · sha256{" "}
                        {artifact.sha256.slice(0, 12)}…
                      </span>
                    </span>
                    <Download
                      size={14}
                      className="shrink-0 text-muted transition-colors group-hover:text-forest"
                    />
                  </a>
                ))}
                <p className="pt-1 text-[10.5px] leading-5 text-muted">
                  产物下载需要登录并通过任务访问校验；被共享成员可下载，被移出项目后立即失效。
                </p>
              </div>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-5">
          <AcceptancePanel
            taskId={task.id}
            isOwner={detail.isOwner}
            canReview={canReview}
            runStatus={run?.status ?? null}
            acceptanceStatus={task.acceptance_status}
            returnReason={task.return_reason}
            adoptionStatus={task.adoption_status}
            adoptionNote={task.adoption_note}
            acceptedAt={task.accepted_at}
          />

          <SharePanel
            taskId={task.id}
            isOwner={detail.isOwner}
            ownerId={owner.id}
            members={members}
            shares={shares}
          />

          <section className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck size={14} className="text-forest" />
              <h2 className="text-[12.5px] font-bold text-ink">运行信息</h2>
            </div>
            <dl className="space-y-2.5 text-[11.5px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">任务 ID</dt>
                <dd className="font-mono text-[10px] text-ink-soft">{shortId(task.id)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">输入版本</dt>
                <dd className="font-mono text-[10px] text-ink-soft">{task.input_version}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">检查模板</dt>
                <dd className="font-mono text-[10px] text-ink-soft">
                  {template?.name ?? "node-test"} v{template?.version ?? "1.0.0"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">当前状态</dt>
                <dd>
                  <StatusPill label={runLabel} tone={runTone} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">实际采用</dt>
                <dd>
                  <StatusPill
                    label={ADOPTION_LABELS[task.adoption_status]}
                    tone={
                      task.adoption_status === "adopted"
                        ? "success"
                        : task.adoption_status === "not_adopted"
                          ? "danger"
                          : task.adoption_status === "planned"
                            ? "info"
                            : "neutral"
                    }
                  />
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-[10.5px] leading-5 text-muted">
              <Sparkles size={12} className="mt-0.5 shrink-0" />
              当前为 Web MVP 演示执行器，不调用 LLM、不使用真实沙箱；Pi 运行器、隔离沙箱与宿主捕获在 G1/G2 接入。
            </div>
          </section>

          <section className="card p-5">
            <div className="mb-2 flex items-center gap-2">
              <Info size={13} className="text-forest" />
              <h2 className="text-[12px] font-bold text-ink">操作提示</h2>
            </div>
            <ul className="space-y-2 text-[10.5px] leading-5 text-muted">
              <li>只有任务所有者可以接受、退回、登记采用与管理共享。</li>
              <li>共享粒度是整条任务与全部结果；被共享者只读。</li>
              <li>若被移出项目，将同时失去该项目内共享任务与产物的访问。</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
