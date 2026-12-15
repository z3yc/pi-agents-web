import { z } from "zod";

import {
  assertSameOrigin,
  handleApiError,
  jsonError,
  jsonOk,
  readBody,
  requireApiSession,
} from "@/lib/api";
import { shareTask } from "@/lib/tasks";

export const runtime = "nodejs";

const schema = z.object({ userId: z.string().min(1, "缺少用户 ID") });

export async function POST(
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
    shareTask(auth.session, id, body.data.userId);
    return jsonOk({ shared: true });
  } catch (error) {
    return handleApiError(error);
  }
}
