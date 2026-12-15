import { z } from "zod";

import {
  assertSameOrigin,
  handleApiError,
  jsonError,
  jsonOk,
  readBody,
  requireApiSession,
} from "@/lib/api";
import { acceptTask, returnTask } from "@/lib/tasks";

export const runtime = "nodejs";

const schema = z.object({
  status: z.enum(["accepted", "returned"]),
  reason: z.string().max(1000, "退回原因不能超过 1000 个字符").optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    if (!assertSameOrigin(request)) return jsonError("请求来源校验失败", 403);
    const auth = await requireApiSession();
    if ("error" in auth) return auth.error;
    const { id } = await context.params;
    const body = await readBody(request, schema);
    if ("error" in body) return jsonError(body.error);
    if (body.data.status === "accepted") {
      acceptTask(auth.session, id);
    } else {
      returnTask(auth.session, id, body.data.reason ?? "");
    }
    return jsonOk({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
