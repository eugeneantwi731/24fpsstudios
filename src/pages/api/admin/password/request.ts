import type { APIRoute } from 'astro';
import { getAdminSupabase } from '../../../../lib/supabase-admin';
import { jsonOk, jsonError } from '../../../../lib/admin-auth';
import { rateLimit, clientIp, tooManyRequests } from '../../../../lib/rate-limit';
import { issueToken } from '../../../../lib/admin/tokens';
import { accountEmail, sendEmail } from '../../../../lib/admin/email';

export const prerender = false;

const SAME_ANSWER = 'If that account has an email address, a reset link is on its way to it. The link works for one hour.';

export const POST: APIRoute = async ({ request, locals }) => {
  const id = (await request.formData()).get('username')?.toString().trim().toLowerCase();
  if (!id) return jsonError(400, 'Enter your username or email.');
  if (!rateLimit(`reset:ip:${clientIp(request)}`, 5, 15 * 60_000)) {
    return tooManyRequests('Too many reset requests. Try again in 15 minutes.');
  }

  const runtime = (locals as any).runtime;
  const env = runtime?.env;
  const send = async () => {
    const db = getAdminSupabase(env);
    const { data: user } = await db.from('admin_users').select('*').eq(id.includes('@') ? 'email' : 'username', id).maybeSingle();
    if (!user?.email) return;
    if (!env.ADMIN_BASE_URL) return console.error('[password/request] ADMIN_BASE_URL is not set');
    const { data: owner } = await db.from('admin_users').select('name, role_line').eq('role', 'main_admin').maybeSingle();
    const token = await issueToken(db, user.id, 'reset');
    // The link's host comes from configuration, never from the request.
    const mail = accountEmail('reset', {
      first: (user.name || user.username).split(' ')[0],
      user: user.username,
      role: user.role,
      by: '',
      link: `${env.ADMIN_BASE_URL}/reset?token=${token}`,
      sender: { name: owner?.name || '24fps', roleLine: owner?.role_line || 'Admin' },
    });
    const sent = await sendEmail(env, { to: user.email, ...mail });
    if (!sent.ok) console.error('[password/request]', sent.error);
  };

  // Answer at once, the same way for every account, so nothing can be learned from the reply.
  const work = send().catch((e) => console.error('[password/request]', e));
  if (runtime?.ctx) runtime.ctx.waitUntil(work);
  else await work;
  return jsonOk({ message: SAME_ANSWER });
};
