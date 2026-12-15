import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-5 py-10">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-forest-soft text-forest">
          <Compass size={21} />
        </div>
        <div className="eyebrow mt-5 justify-center">404</div>
        <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.03em] text-ink">
          页面不存在或无权访问
        </h1>
        <p className="mt-2 text-[12.5px] leading-6 text-muted">
          该任务可能未对你共享，或当前租户/项目无权查看。任务默认私有；项目管理者也不会自动看到其他成员的任务。
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/" className="btn btn-primary">
            <ArrowLeft size={14} /> 返回工作台
          </Link>
          <Link href="/tasks" className="btn btn-secondary">
            查看我的任务
          </Link>
        </div>
      </div>
    </div>
  );
}
