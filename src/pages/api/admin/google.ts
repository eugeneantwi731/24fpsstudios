// Continue with Google on the admin. Only an email already on an admin account gets in.
import type { APIRoute } from 'astro';
import { rateLimit, clientIp, tooManyRequests } from '../../../lib/rate-limit';
import { adminByEmail } from '../../../lib/admin/both';
import { openAdmin, openOther } from '../../../lib/admin/enter';
import { adminHref } from '../../../lib/admin/routing';
import { crewAccountFor, noteMemberTry } from '../../../lib/admin/member-try';
import { authorizeUrl, claims, googleReady, idToken } from '../../../lib/crew/google';
import { setup } from '../../../lib/crew/web';

export const prerender = false;

const COOKIE = 'admin_google';

export const GET: APIRoute = async (ctx) => {
  const { url, cookies, locals, request, redirect } = ctx;
  const { env, db } = setup(locals);
  const signIn = adminHref(url.hostname, '/sign-in');
  if (!googleReady(env)) return redirect(signIn);
  if (!rateLimit(`admin:google:${clientIp(request)}`, 20, 15 * 60_000)) return tooManyRequests('Too many tries. Wait 15 minutes.');
  const redirectUri = `${url.origin}/api/admin/google`;
  const code = url.searchParams.get('code');

  if (!code && !url.searchParams.has('error')) {
    const ask = { state: crypto.randomUUID(), nonce: crypto.randomUUID(), keep: url.searchParams.get('keep') === 'on' };
    cookies.set(COOKIE, JSON.stringify(ask), { path: '/', httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600 });
    return redirect(authorizeUrl(env, redirectUri, ask.state, ask.nonce));
  }

  let ask: any = null;
  try { ask = cookies.get(COOKIE)?.json(); } catch { /* a cookie that is not ours */ }
  cookies.delete(COOKIE, { path: '/' });
  if (!code || !ask || url.searchParams.get('state') !== ask.state) return redirect(`${signIn}?google=failed`);
  const token = await idToken(env, code, redirectUri);
  const email = token ? claims(env, token, ask.nonce) : null;
  if (!email) return redirect(`${signIn}?google=failed`);

  const user = await adminByEmail(db, email);
  if (!user) {
    const member = await crewAccountFor(db, email.toLowerCase());
    if (member) await noteMemberTry(env, db, member);
    return redirect(`${signIn}?google=none`);
  }
  await openAdmin(ctx, user, ask.keep);
  await openOther(ctx, 'admin', { id: user.id, email }, true, ask.keep);
  return redirect(adminHref(url.hostname, '/'));
};
