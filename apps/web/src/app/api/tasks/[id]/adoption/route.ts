import { z } from "zod";

import {
  assertSameOrigin,
  handleApiError,
  jsonError,
  jsonOk,
  readBody,
  requireApiSession,
} from "@/lib/api";
import { setAdoption } from "@/lib/tasks";

export const runtime = "nodejs";

const schema = z.object({
  status: z.enum(["unknown", "planned", "adopted", "not_adopted"]),
  note: z.string().max(500, "采用备注不能超过 500 个字符").optional().default(""),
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
    setAdoption(auth.session, id, body.data.status, body.data.note);
    return jsonOk({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
