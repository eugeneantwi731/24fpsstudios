// The two halves of Continue with Google: off to Google, and back with the answer.
import type { APIRoute } from 'astro';
import { rateLimit, clientIp, tooManyRequests } from '../../../lib/rate-limit';
import { authorizeUrl, claims, connectGoogle, enterWithGoogle, googleReady, idToken } from '../../../lib/crew/google';
import { openOther } from '../../../lib/admin/enter';
import { openInvite } from '../../../lib/crew/accounts';
import { later } from '../../../lib/crew/later';
import { mail } from '../../../lib/crew/mail';
import { about, crewUrl, keepSignedIn, setup, signedIn } from '../../../lib/crew/web';

export const prerender = false;

const COOKIE = 'crew_google';
const SITE = /^https:\/\/(www\.)?24fpsstudios\.com(\/|$)/;

export const GET: APIRoute = async (ctx) => {
  const { url, cookies, locals, request, redirect } = ctx;
  const { env, db } = setup(locals);
  const home = crewUrl(url, '/');
  if (!googleReady(env)) return redirect(home);
  if (!rateLimit(`crew:google:${clientIp(request)}`, 30, 15 * 60_000)) return tooManyRequests('Too many tries. Wait 15 minutes.');
  const redirectUri = `${url.origin}/api/crew/google`;
  const code = url.searchParams.get('code');

  if (!code && !url.searchParams.has('error')) {
    const ask = {
      state: crypto.randomUUID(), nonce: crypto.randomUUID(),
      mode: url.searchParams.get('mode') ?? 'signin', invite: url.searchParams.get('invite') ?? '',
      username: url.searchParams.get('username') ?? '', keep: url.searchParams.get('keep') === 'on', back: url.searchParams.get('back') ?? '',
    };
    cookies.set(COOKIE, JSON.stringify(ask), { path: '/', httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600 });
    return redirect(authorizeUrl(env, redirectUri, ask.state, ask.nonce));
  }

  let ask: any = null;
  try { ask = cookies.get(COOKIE)?.json(); } catch { /* a cookie that is not ours */ }
  cookies.delete(COOKIE, { path: '/' });
  // Where a problem is shown: the page they started from.
  const note = (why: string) => redirect(
    ask?.mode === 'welcome' ? `${crewUrl(url, '/welcome')}?invite=${encodeURIComponent(ask.invite)}&google=${why}`
      : ask?.mode === 'connect' ? `${home}?google=${why}#settings` : `${home}?google=${why}`);
  if (!code || !ask || url.searchParams.get('state') !== ask.state) return note('failed');
  const token = await idToken(env, code, redirectUri);
  const email = token ? claims(env, token, ask.nonce) : null;
  if (!email) return note('failed');

  if (ask.mode === 'connect') {
    const me = await signedIn(ctx);
    if (!me) return redirect(home);
    if (!await connectGoogle(db, me.id, email)) return note('mismatch');
    await later(locals, mail(env, 'google-on', { email: me.email, first: me.first }, about(request)));
    return redirect(`${home}#settings`);
  }
  // An invite link is for one email; another Google account is turned away.
  if (ask.mode === 'welcome') {
    const invited = await openInvite(db, ask.invite);
    if (!invited || invited.email !== email) return note('mismatch');
  }
  const res = await enterWithGoogle(db, email, { username: ask.username });
  if (!res.ok) return note(res.reason);
  await keepSignedIn(ctx, res.account, ask.keep);
  await openOther(ctx, 'crew', { id: res.account.id, email }, true, ask.keep);
  return redirect(SITE.test(ask.back) ? ask.back : home);
};
