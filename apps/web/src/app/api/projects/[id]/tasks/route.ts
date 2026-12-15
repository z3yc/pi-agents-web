import { z } from "zod";

import {
  assertSameOrigin,
  handleApiError,
  jsonError,
  jsonOk,
  readBody,
  requireApiSession,
} from "@/lib/api";
import { createTask } from "@/lib/tasks";

export const runtime = "nodejs";

const schema = z.object({
  title: z.string().trim().min(1, "请输入任务标题").max(120, "任务标题不能超过 120 个字符"),
  goal: z.string().trim().min(1, "请描述任务目标").max(4000, "任务目标不能超过 4000 个字符"),
  scenario: z.enum(["fix", "diagnose"]).default("fix"),
});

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
    const result = createTask(auth.session, id, body.data);
    return jsonOk(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
