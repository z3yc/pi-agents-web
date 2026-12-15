import {
  assertSameOrigin,
  handleApiError,
  jsonError,
  jsonOk,
  requireApiSession,
} from "@/lib/api";
import { removeProjectMember } from "@/lib/projects";

export const runtime = "nodejs";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; userId: string }> },
): Promise<Response> {
  try {
    if (!assertSameOrigin(request)) return jsonError("请求来源校验失败", 403);
    const auth = await requireApiSession();
    if ("error" in auth) return auth.error;
    const { id, userId } = await context.params;
    removeProjectMember(auth.session, id, userId);
    return jsonOk({ removed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
