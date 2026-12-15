import { cookies } from "next/headers";

import { assertSameOrigin, handleApiError, jsonError, jsonOk } from "@/lib/api";
import {
  deleteSessionByToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  TENANT_COOKIE,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  try {
    if (!assertSameOrigin(request)) return jsonError("请求来源校验失败", 403);
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (token) deleteSessionByToken(token);
    const response = jsonOk({ loggedOut: true });
    response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(0), maxAge: 0 });
    response.cookies.set(TENANT_COOKIE, "", { ...sessionCookieOptions(0), maxAge: 0 });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
