import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { hashToken, randomToken, verifyPassword } from "./crypto";
import { dbAll, dbGet, dbRun } from "./db";
import type {
  MembershipInfo,
  SessionContext,
  SessionUser,
  TenantRole,
} from "./types";
import { newId, nowIso } from "./util";
import { writeAudit } from "./audit";
import { ensureQueue } from "./run-queue";

export const SESSION_COOKIE = "pi_session";
export const TENANT_COOKIE = "pi_tenant";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const TENANT_COOKIE_TTL_SECONDS = 30 * 24 * 60 * 60;

export function sessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.PI_AGENTS_COOKIE_SECURE === "1",
    path: "/",
    maxAge,
  };
}

export function getMemberships(userId: string): MembershipInfo[] {
  return dbAll<{
    tenant_id: string;
    name: string;
    slug: string;
    role: TenantRole;
  }>(
    `SELECT m.tenant_id, t.name, t.slug, m.role
     FROM memberships m JOIN tenants t ON t.id = m.tenant_id
     WHERE m.user_id = ?
     ORDER BY t.name`,
    userId,
  ).map((row) => ({
    tenantId: row.tenant_id,
    tenantName: row.name,
    tenantSlug: row.slug,
    role: row.role,
  }));
}

export async function getSession(): Promise<SessionContext | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = dbGet<{
    token_hash: string;
    user_id: string;
    expires_at: string;
    email: string;
    name: string;
  }>(
    `SELECT s.token_hash, s.user_id, s.expires_at, u.email, u.name
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    hashToken(token),
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    dbRun("DELETE FROM sessions WHERE token_hash = ?", row.token_hash);
    return null;
  }
  const memberships = getMemberships(row.user_id);
  if (memberships.length === 0) return null;
  const tenantCookie = store.get(TENANT_COOKIE)?.value;
  const currentTenant =
    memberships.find((m) => m.tenantId === tenantCookie) ?? memberships[0];
  const user: SessionUser = { id: row.user_id, email: row.email, name: row.name };
  ensureQueue();
  return { user, memberships, currentTenant, tokenHash: row.token_hash };
}

export async function requireSession(): Promise<SessionContext> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export function authenticate(email: string, password: string): SessionUser | null {
  const normalized = email.trim().toLowerCase();
  const row = dbGet<{
    id: string;
    email: string;
    name: string;
    password_hash: string;
  }>("SELECT id, email, name, password_hash FROM users WHERE lower(email) = ?", normalized);
  if (!row) {
    // Keep a similar cost for unknown addresses to reduce timing signal.
    verifyPassword(password, "scrypt$16384$8$1$00$00");
    return null;
  }
  if (!verifyPassword(password, row.password_hash)) return null;
  return { id: row.id, email: row.email, name: row.name };
}

export function createSession(user: SessionUser): string {
  const token = randomToken();
  const now = nowIso();
  const expires = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  dbRun("DELETE FROM sessions WHERE expires_at <= ?", now);
  dbRun(
    "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    hashToken(token),
    user.id,
    now,
    expires,
  );
  const memberships = getMemberships(user.id);
  writeAudit({
    tenantId: memberships[0]?.tenantId ?? null,
    actorId: user.id,
    action: "auth.login",
    objectType: "user",
    objectId: user.id,
  });
  return token;
}

export function deleteSessionByToken(token: string): void {
  dbRun("DELETE FROM sessions WHERE token_hash = ?", hashToken(token));
}

export function clearSessionCookies(response: {
  cookies: {
    set: (name: string, value: string, options: Record<string, unknown>) => unknown;
  };
}): void {
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(0), maxAge: 0 });
  response.cookies.set(TENANT_COOKIE, "", { ...sessionCookieOptions(0), maxAge: 0 });
}
