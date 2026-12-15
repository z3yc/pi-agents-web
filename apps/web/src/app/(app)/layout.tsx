import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireSession();
  return (
    <AppShell
      user={session.user}
      currentTenant={session.currentTenant}
      memberships={session.memberships}
    >
      {children}
    </AppShell>
  );
}
