import { z } from "zod";

import {
  assertSameOrigin,
  handleApiError,
  jsonError,
  jsonOk,
  readBody,
  requireApiSession,
} from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import {
  sessionCookieOptions,
  TENANT_COOKIE,
  TENANT_COOKIE_TTL_SECONDS,
} from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({ tenantId: z.string().min(1, "缺少租户 ID") });

export async function POST(request: Request): Promise<Response> {
  try {
    if (!assertSameOrigin(request)) return jsonError("请求来源校验失败", 403);
    const auth = await requireApiSession();
    if ("error" in auth) return auth.error;
    const body = await readBody(request, schema);
    if ("error" in body) return jsonError(body.error);
    const membership = auth.session.memberships.find(
      (m) => m.tenantId === body.data.tenantId,
    );
    if (!membership) return jsonError("无权访问该租户", 403);
    const response = jsonOk({ tenantId: membership.tenantId });
    response.cookies.set(
      TENANT_COOKIE,
      membership.tenantId,
      sessionCookieOptions(TENANT_COOKIE_TTL_SECONDS),
    );
    writeAudit({
      tenantId: membership.tenantId,
      actorId: auth.session.user.id,
      action: "auth.tenant.switch",
      objectType: "tenant",
      objectId: membership.tenantId,
    });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
