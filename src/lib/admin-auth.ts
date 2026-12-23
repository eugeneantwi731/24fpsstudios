// ============================================================
// Shared session + role check for admin API routes.
//
// Every protected /api/admin/* route should start by calling
// requireRole() to (a) confirm there's a valid, non-expired
// session cookie and (b) confirm the logged-in user's role is
// allowed to perform this action. Nothing about role is ever
// trusted from the client — it's always re-derived here from
// the session token, server-side, using the service-role client.
// ============================================================

import type { AstroCookies } from 'astro';
import { getAdminSupabase } from './supabase-admin';
import type { Role } from './admin/permissions';
import { resolveSession, type SessionUser } from './admin/sessions';

export type AdminRole = Role;

export type AuthedAdmin = SessionUser;

interface RequireRoleResult {
  ok: true;
  admin: AuthedAdmin;
  supabase: ReturnType<typeof getAdminSupabase>;
}

interface RequireRoleFailure {
  ok: false;
  status: number;
  error: string;
}

/**
 * Validates the admin_session cookie and, if allowedRoles is given,
 * confirms the admin's role is one of them. The main admin passes
 * anywhere an admin does.
 */
export async function requireRole(
  { cookies, locals }: { cookies: AstroCookies; locals: App.Locals },
  allowedRoles?: AdminRole[]
): Promise<RequireRoleResult | RequireRoleFailure> {
  const token = cookies.get('admin_session')?.value;
  if (!token) return { ok: false, status: 401, error: 'Not authenticated' };

  const env = (locals as any).runtime?.env;
  const supabase = getAdminSupabase(env);
  const admin = await resolveSession(supabase, env.SESSIONS, token);
  if (!admin) return { ok: false, status: 401, error: 'Session expired' };

  const allowed = !allowedRoles || allowedRoles.includes(admin.role)
    || (admin.role === 'main_admin' && allowedRoles.includes('admin'));
  if (!allowed) return { ok: false, status: 403, error: 'Insufficient permissions' };

  return { ok: true, admin, supabase };
}

export function jsonError(status: number, error: string) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function jsonOk(body: Record<string, unknown> = { success: true }, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
