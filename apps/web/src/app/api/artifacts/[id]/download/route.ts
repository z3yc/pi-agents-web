import fs from "node:fs";
import path from "node:path";

import {
  handleApiError,
  jsonError,
  requireApiSession,
} from "@/lib/api";
import { getDataDir } from "@/lib/paths";
import { getArtifactForSession } from "@/lib/tasks";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const auth = await requireApiSession();
    if ("error" in auth) return auth.error;
    const { id } = await context.params;
    const result = getArtifactForSession(id, auth.session);
    if (!result) return jsonError("产物不存在或无权访问", 404);
    const dataDir = path.resolve(getDataDir());
    const filePath = path.resolve(dataDir, result.artifact.rel_path);
    if (!filePath.startsWith(dataDir + path.sep)) {
      return jsonError("非法产物路径", 400);
    }
    if (!fs.existsSync(filePath)) return jsonError("产物文件不存在", 404);
    const file = fs.readFileSync(filePath);
    const filename = result.artifact.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const contentType = filename.endsWith(".diff")
      ? "text/plain; charset=utf-8"
      : "text/plain; charset=utf-8";
    return new Response(new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
