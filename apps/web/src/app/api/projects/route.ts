import { z } from "zod";

import {
  assertSameOrigin,
  handleApiError,
  jsonError,
  jsonOk,
  readBody,
  requireApiSession,
} from "@/lib/api";
import { createProject, listProjects } from "@/lib/projects";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(1, "请输入项目名称").max(80, "项目名称不能超过 80 个字符"),
  description: z
    .string()
    .trim()
    .max(500, "项目描述不能超过 500 个字符")
    .optional()
    .default(""),
});

export async function GET(): Promise<Response> {
  try {
    const auth = await requireApiSession();
    if ("error" in auth) return auth.error;
    return jsonOk(listProjects(auth.session));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    if (!assertSameOrigin(request)) return jsonError("请求来源校验失败", 403);
    const auth = await requireApiSession();
    if ("error" in auth) return auth.error;
    const body = await readBody(request, schema);
    if ("error" in body) return jsonError(body.error);
    const project = createProject(auth.session, body.data);
    return jsonOk({ projectId: project.id }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
