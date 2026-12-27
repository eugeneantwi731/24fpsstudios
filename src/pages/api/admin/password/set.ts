import type { APIRoute } from 'astro';
import { getAdminSupabase } from '../../../../lib/supabase-admin';
import { jsonOk, jsonError } from '../../../../lib/admin-auth';
import { rateLimit, clientIp, tooManyRequests } from '../../../../lib/rate-limit';
import { useToken } from '../../../../lib/admin/tokens';
import { passwordError, setPassword } from '../../../../lib/admin/password';
import { note } from '../../../../lib/admin/activity';
import { createSession, resolveSession } from '../../../../lib/admin/sessions';

export const prerender = false;

// Three ways in: an invite link, a reset link, or a first sign-in with a
// password somebody else typed (no token, already signed in).
export const POST: APIRoute = async ({ request, cookies, locals }) => {
  if (!rateLimit(`setpw:ip:${clientIp(request)}`, 10, 15 * 60_000)) return tooManyRequests();

  const form = await request.formData();
  const password = form.get('password')?.toString() ?? '';
  const problem = passwordError(password, form.get('again')?.toString() ?? '');
  if (problem) return jsonError(400, problem); // checked first, so the link is not spent

  const env = (locals as any).runtime?.env;
  const db = getAdminSupabase(env);
  const token = form.get('token')?.toString();
  const kind = form.get('kind')?.toString() === 'invite' ? 'invite' : 'reset';

  let userId: string | undefined;
  if (token) {
    userId = (await useToken(db, token, kind))?.adminId;
  } else {
    const current = cookies.get('admin_session')?.value;
    const user = current ? await resolveSession(db, env.SESSIONS, current) : null;
    if (user?.mustChangePassword) userId = user.id;
  }
  const saved = userId ? await setPassword(db, userId, password) : null;
  if (!saved) return jsonError(410, 'expired');

  const session = await createSession(env.SESSIONS, saved, false);
  await note(env, db, 'admin', saved.id, session, 'in', request);
  cookies.set('admin_session', session, { path: '/', httpOnly: true, secure: true, sameSite: 'lax' });
  return jsonOk();
};
