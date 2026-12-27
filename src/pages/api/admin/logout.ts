import type { APIRoute } from 'astro';
import { note } from '../../../lib/admin/activity';
import { getAdminSupabase } from '../../../lib/supabase-admin';
import { destroySession, readSession } from '../../../lib/admin/sessions';
import { adminHref } from '../../../lib/admin/routing';

export const prerender = false;

export const POST: APIRoute = async ({ cookies, redirect, locals, url, request }) => {
  const token = cookies.get('admin_session')?.value;
  if (token) {
    const env = (locals as any).runtime?.env;
    const session = await readSession(env.SESSIONS, token);
    if (session) await note(env, getAdminSupabase(env), 'admin', session.userId, token, 'out', request);
    await destroySession(env.SESSIONS, token);
    cookies.delete('admin_session', { path: '/' });
  }
  return redirect(adminHref(url.hostname, '/sign-in'));
};
