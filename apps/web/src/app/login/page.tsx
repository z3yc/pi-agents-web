import { redirect } from "next/navigation";

import { LoginForm } from "@/components/login-form";
import { getSession } from "@/lib/auth";
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts";

export const metadata = { title: "登录" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/");
  return <LoginForm accounts={DEMO_ACCOUNTS} />;
}
