"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Sparkles,
} from "lucide-react";

import { TENANT_ROLE_LABELS } from "@/lib/labels";
import type { MembershipInfo, SessionUser } from "@/lib/types";
import { cin, initials } from "@/lib/ui";

const NAV = [
  { href: "/", label: "工作台", icon: LayoutDashboard },
  { href: "/projects", label: "项目", icon: FolderKanban },
  { href: "/tasks", label: "任务", icon: ListChecks },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  user,
  currentTenant,
  memberships,
  children,
}: {
  user: SessionUser;
  currentTenant: MembershipInfo;
  memberships: MembershipInfo[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function switchTenant(tenantId: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/session/tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error ?? "切换租户失败");
      }
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "切换租户失败");
      setBusy(false);
    }
  }

  async function logout() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/login";
    } catch {
      setError("退出失败，请重试");
      setBusy(false);
    }
  }

  const brand = (
    <div className="flex items-center gap-2.5">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-moss font-display text-[22px] font-bold leading-none text-forest-deep">
        π
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-white">
            Pi 企业智能体
          </span>
          <span className="rounded-full border border-white/15 bg-white/[0.07] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-moss">
            Web MVP
          </span>
        </div>
        <div className="mt-0.5 whitespace-nowrap text-[9px] tracking-[0.12em] text-white/40">
          ENTERPRISE AGENT WORKSPACE
        </div>
      </div>
    </div>
  );

  const tenantSelect = (
    <div>
      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
        当前租户
      </div>
      {memberships.length > 1 ? (
        <select
          aria-label="切换租户"
          value={currentTenant.tenantId}
          disabled={busy}
          onChange={(event) => void switchTenant(event.target.value)}
          className="w-full rounded-[10px] border border-white/15 bg-[#17332a] px-2.5 py-2 text-[12px] font-medium text-white outline-none disabled:opacity-50"
        >
          {memberships.map((membership) => (
            <option
              key={membership.tenantId}
              value={membership.tenantId}
              className="text-ink"
            >
              {membership.tenantName} · {TENANT_ROLE_LABELS[membership.role]}
            </option>
          ))}
        </select>
      ) : (
        <div className="rounded-[10px] border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[12px] text-white/80">
          {currentTenant.tenantName}
        </div>
      )}
    </div>
  );

  const userCard = (
    <div className="flex items-center gap-2.5 rounded-[14px] border border-white/10 bg-white/[0.04] p-2.5">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-moss text-[11px] font-bold text-forest-deep">
        {initials(user.name)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[12.5px] font-semibold text-white/90">
          {user.name}
        </div>
        <div className="truncate text-[10.5px] text-white/45">
          {TENANT_ROLE_LABELS[currentTenant.role]} · {user.email}
        </div>
      </div>
      <button
        type="button"
        onClick={() => void logout()}
        disabled={busy}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/45 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
        aria-label="退出登录"
        title="退出登录"
      >
        <LogOut size={14} />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper text-ink lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 flex-col bg-forest-deep px-4 py-5 text-white lg:flex">
        <div className="px-2.5">{brand}</div>
        <nav className="mt-8 space-y-1" aria-label="主导航">
          <div className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/30">
            工作区
          </div>
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="sidebar-link"
                data-active={active}
              >
                {active ? <span className="nav-active-bar" aria-hidden /> : null}
                <Icon
                  size={16}
                  strokeWidth={1.9}
                  className={cin("sidebar-icon", active ? "text-moss" : "text-white/40")}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3">
          <div className="rounded-[14px] border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-moss/90">
              <Sparkles size={11} /> Web MVP
            </div>
            <p className="mt-1.5 text-[11px] leading-[1.7] text-white/50">
              当前使用演示执行器，不调用 LLM。Pi、真实沙箱与模型网关在 G1/G2 接入。
            </p>
          </div>
          {tenantSelect}
          {userCard}
          {error ? (
            <p className="px-1 text-[11px] leading-5 text-[#f5b3ac]">{error}</p>
          ) : null}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 bg-forest-deep px-4 py-3 text-white lg:hidden">
          <div className="flex items-center justify-between gap-3">
            {brand}
            <button
              type="button"
              onClick={() => void logout()}
              disabled={busy}
              className="grid h-8 w-8 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
              aria-label="退出登录"
            >
              <LogOut size={15} />
            </button>
          </div>
          <nav className="mt-3 flex items-center gap-1" aria-label="移动端主导航">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cin(
                    "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium",
                    active
                      ? "bg-white/10 text-white"
                      : "text-white/55 hover:bg-white/5 hover:text-white/90",
                  )}
                >
                  <Icon size={13} /> {item.label}
                </Link>
              );
            })}
            <span className="ml-auto truncate text-[11px] text-white/40">
              {currentTenant.tenantName}
            </span>
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1380px] px-5 pb-16 pt-6 md:px-8 lg:px-10 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
