"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowRight,
  FlaskConical,
  GitCompareArrows,
  Loader2,
  ShieldCheck,
} from "lucide-react";

import type { DemoAccount } from "@/lib/demo-accounts";
import { DEMO_PASSWORD } from "@/lib/demo-accounts";
import { initials } from "@/lib/ui";

export function LoginForm({ accounts }: { accounts: DemoAccount[] }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function login(nextEmail: string, nextPassword: string, key: string) {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });
      const data = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(data?.error ?? "登录失败，请检查账号与密码");
      }
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败，请重试");
      setBusy(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await login(email, password, "manual");
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.06fr_0.94fr]">
      <section className="login-grid relative hidden min-h-screen flex-col justify-between overflow-hidden p-12 text-paper lg:flex xl:p-16">
        <div className="relative z-10 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-[12px] bg-moss font-display text-[24px] font-bold leading-none text-forest-deep">
            π
          </div>
          <div>
            <div className="text-[14px] font-semibold tracking-[-0.01em] text-white">
              Pi 企业智能体
            </div>
            <div className="mt-0.5 text-[10px] tracking-[0.16em] text-white/40">
              ENTERPRISE AGENT WORKSPACE
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-[560px]">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[11px] font-medium text-moss/90">
            <span className="h-1.5 w-1.5 rounded-full bg-moss" />
            Web MVP · 从任务到可复核结果
          </div>
          <h1 className="font-display text-[46px] font-medium leading-[1.18] tracking-[-0.02em] text-[#faf8f1] xl:text-[56px]">
            让每一次执行，
            <br />
            都有据可查。
          </h1>
          <p className="mt-6 max-w-[480px] text-[14px] leading-[1.9] text-white/60">
            把任务交给智能体，把结果留在手里。平台化地保存运行步骤、检查结论、代码差异与产物，
            让团队可以复核、接受，并决定是否真正采用。
          </p>
          <div className="mt-9 space-y-3.5">
            {[
              {
                icon: FlaskConical,
                title: "平台判定检查",
                text: "在独立工作副本上运行检查模板；检查通过不等于代码正确。",
              },
              {
                icon: GitCompareArrows,
                title: "差异与证据",
                text: "每次运行留下真实 diff、检查输出与产物哈希。",
              },
              {
                icon: ShieldCheck,
                title: "最小能力边界",
                text: "模板-only、无自由 Shell、无外网；真实沙箱在 G1 接入。",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border border-white/10 bg-white/[0.05] text-moss">
                    <Icon size={15} strokeWidth={1.8} />
                  </span>
                  <div>
                    <div className="text-[12.5px] font-semibold text-white/90">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-[11.5px] leading-6 text-white/45">
                      {item.text}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[10.5px] tracking-[0.08em] text-white/30">
          <span>PI AGENTS · WEB MVP</span>
          <span>2026 · INVITE ONLY</span>
        </div>
        <div className="pointer-events-none absolute -bottom-40 -right-32 h-[520px] w-[520px] rounded-full border border-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-[360px] w-[360px] rounded-full border border-white/[0.05]" />
      </section>

      <section className="flex min-h-screen items-center justify-center bg-paper px-5 py-10 sm:px-8">
        <div className="w-full max-w-[470px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="grid h-9 w-9 place-items-center rounded-[11px] bg-forest-deep font-display text-[22px] font-bold leading-none text-moss">
              π
            </div>
            <div>
              <div className="text-[13px] font-semibold text-ink">Pi 企业智能体</div>
              <div className="text-[10px] tracking-[0.14em] text-muted">
                ENTERPRISE AGENT WORKSPACE
              </div>
            </div>
          </div>

          <div className="mb-6">
            <div className="eyebrow mb-2.5">欢迎回来</div>
            <h2 className="text-[28px] font-semibold tracking-[-0.035em] text-ink">
              登录工作区
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-muted">
              Web MVP 为邀请制演示环境。选择一个演示账号即可进入，或使用邮箱密码登录。
            </p>
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[12px] font-bold tracking-[0.02em] text-ink">
                演示账号
              </h3>
              <span className="rounded-full border border-line bg-paper px-2 py-0.5 font-mono text-[10px] text-muted">
                密码 {DEMO_PASSWORD}
              </span>
            </div>
            <div className="space-y-2">
              {accounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => void login(account.email, DEMO_PASSWORD, account.email)}
                  disabled={Boolean(busy)}
                  className="group flex w-full items-center gap-3 rounded-[13px] border border-line bg-[#fdfcf9] px-3 py-2.5 text-left transition-colors hover:border-[#c8d9d1] hover:bg-[#f8fbf9] disabled:opacity-60"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest-soft text-[11px] font-bold text-forest">
                    {initials(account.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <span className="text-[12.5px] font-semibold text-ink">
                        {account.name}
                      </span>
                      <span className="font-mono text-[10px] text-muted">
                        {account.email}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                      {account.label}
                    </span>
                  </span>
                  {busy === account.email ? (
                    <Loader2 size={14} className="animate-spin text-forest" />
                  ) : (
                    <ArrowRight
                      size={14}
                      className="text-line-strong transition-all group-hover:translate-x-0.5 group-hover:text-forest"
                    />
                  )}
                </button>
              ))}
            </div>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-line" />
              <span className="text-[10px] tracking-[0.08em] text-muted">或使用邮箱密码</span>
              <div className="h-px flex-1 bg-line" />
            </div>

            <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3">
              <div>
                <label htmlFor="email" className="field-label">
                  邮箱
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.test"
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="password" className="field-label">
                  密码
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="输入演示密码"
                  className="input"
                />
              </div>
              {error ? (
                <div
                  role="alert"
                  className="rounded-[10px] border border-[#f0c4bf] bg-danger-soft px-3 py-2 text-[12px] leading-5 text-danger"
                >
                  {error}
                </div>
              ) : null}
              <button
                type="submit"
                disabled={Boolean(busy)}
                className="btn btn-primary w-full"
              >
                {busy === "manual" ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> 登录中…
                  </>
                ) : (
                  <>
                    登录 <ArrowRight size={14} />
                  </>
                )}
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-[11px] leading-5 text-muted">
            仅用于邀请制演示；账号、项目与任务数据均为演示数据。
            <br />
            正式环境将接入企业身份、真实沙箱与 Pi 运行器。
          </p>
        </div>
      </section>
    </div>
  );
}
