import type { APIRoute } from 'astro';
import { getAdminSupabase } from '../../../lib/supabase-admin';
import { verifyPassword } from '../../../lib/auth';
import { note } from '../../../lib/admin/activity';
import { createSession, LONG_SESSION } from '../../../lib/admin/sessions';
import { rateLimit, clientIp, tooManyRequests } from '../../../lib/rate-limit';
import { wasRemoved } from '../../../lib/admin/people';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const form = await request.formData();
  const username = form.get('username')?.toString().trim().toLowerCase();
  const password = form.get('password')?.toString();
  const persistent = form.get('keep') === 'on';

  if (!username || !password) {
    return new Response(JSON.stringify({ error: 'Missing fields' }), {
      status: 400, headers: { 'Content-Type': 'application/json' },
    });
  }

  // Throttle by IP and by username (15 min window) to blunt brute-force.
  const ip = clientIp(request);
  if (!rateLimit(`login:ip:${ip}`, 10, 15 * 60_000) ||
      !rateLimit(`login:user:${username}`, 8, 15 * 60_000)) {
    return tooManyRequests('Too many login attempts. Try again in 15 minutes.');
  }

  const runtimeEnv = (locals as any).runtime?.env;
  const supabase = getAdminSupabase(runtimeEnv);

  const { data: user, error: fetchError } = await supabase
    .from('admin_users')
    .select('*')
    .eq(username.includes('@') ? 'email' : 'username', username)
    .maybeSingle();

  if (fetchError) console.error('[login] user lookup failed:', fetchError.message);

  const dummyHash = '0'.repeat(32) + ':' + '0'.repeat(64);
  const valid = user
    ? await verifyPassword(password, user.password_hash)
    : await verifyPassword(password, dummyHash).then(() => false);

  if (!user && await wasRemoved(supabase, username, password)) {
    return new Response(JSON.stringify({ error: 'You no longer have access to the admin. Ask an admin if this is a mistake.' }), {
      status: 403, headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!user || !valid) {
    return new Response(JSON.stringify({ error: 'Invalid credentials' }), {
      status: 401, headers: { 'Content-Type': 'application/json' },
    });
  }

  const env = (locals as any).runtime?.env;
  const token = await createSession(env.SESSIONS, user, persistent);
  await supabase.from('admin_users').update({ last_sign_in: new Date().toISOString() }).eq('id', user.id);
  await note(env, supabase, 'admin', user.id, token, 'in', request);

  // Without "Keep me signed in" the cookie ends with the browser session.
  cookies.set('admin_session', token, {
    path:     '/',
    httpOnly: true,
    secure:   true,
    sameSite: 'lax',
    ...(persistent ? { maxAge: LONG_SESSION } : {}),
  });

  return new Response(JSON.stringify({ success: true, mustChangePassword: Boolean(user.must_change_password) }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  });
};
