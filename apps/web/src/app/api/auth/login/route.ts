import { z } from "zod";

import {
  assertSameOrigin,
  handleApiError,
  jsonError,
  jsonOk,
  readBody,
} from "@/lib/api";
import {
  authenticate,
  createSession,
  getMemberships,
  SESSION_COOKIE,
  sessionCookieOptions,
  TENANT_COOKIE,
  TENANT_COOKIE_TTL_SECONDS,
} from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().trim().min(1, "请输入邮箱").email("邮箱格式不正确"),
  password: z.string().min(1, "请输入密码").max(200, "密码过长"),
});

export async function POST(request: Request): Promise<Response> {
  try {
    if (!assertSameOrigin(request)) return jsonError("请求来源校验失败", 403);
    const body = await readBody(request, schema);
    if ("error" in body) return jsonError(body.error);
    const user = authenticate(body.data.email, body.data.password);
    if (!user) return jsonError("邮箱或密码不正确", 401);
    const memberships = getMemberships(user.id);
    if (memberships.length === 0) return jsonError("该账号没有可用的租户", 403);
    const token = createSession(user);
    const response = jsonOk({ user, memberships });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    response.cookies.set(
      TENANT_COOKIE,
      memberships[0].tenantId,
      sessionCookieOptions(TENANT_COOKIE_TTL_SECONDS),
    );
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
