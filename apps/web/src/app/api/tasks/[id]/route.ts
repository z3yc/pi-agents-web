import {
  handleApiError,
  jsonError,
  jsonOk,
  requireApiSession,
} from "@/lib/api";
import { getTaskDetail } from "@/lib/tasks";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const auth = await requireApiSession();
    if ("error" in auth) return auth.error;
    const { id } = await context.params;
    const detail = getTaskDetail(id, auth.session);
    if (!detail) return jsonError("任务不存在或无权访问", 404);
    return jsonOk(detail);
  } catch (error) {
    return handleApiError(error);
  }
}
