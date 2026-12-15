import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Pi 企业智能体",
    template: "%s · Pi 企业智能体",
  },
  description:
    "把任务交给智能体，把结果留在手里。Pi 企业智能体 Web MVP：可审查的任务、检查与差异。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
