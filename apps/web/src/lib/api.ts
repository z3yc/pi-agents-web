import { NextResponse } from "next/server";
import type { ZodType } from "zod";

import { getSession } from "./auth";
import { AppError } from "./errors";
import type { SessionContext } from "./types";

export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ ok: true, data }, init);
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export function assertSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function readBody<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<{ data: T } | { error: string }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { error: "请求内容不是有效的 JSON" };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.message ?? "请求参数无效" };
  }
  return { data: parsed.data };
}

export async function requireApiSession(): Promise<
  { session: SessionContext } | { error: NextResponse }
> {
  const session = await getSession();
  if (!session) return { error: jsonError("请先登录", 401) };
  return { session };
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return jsonError(error.message, error.status);
  }
  console.error("[api] unexpected error", error);
  return jsonError("服务器内部错误，请稍后重试", 500);
}
