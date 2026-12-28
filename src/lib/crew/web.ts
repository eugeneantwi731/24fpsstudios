// Shared by the Crew pages and calls: who is signed in, the cookie and replies.

import { device } from '../admin/activity';
import { sharedDomain } from '../admin/both';
import { readRow } from '../admin/access';
import { later } from './later';
import { mail } from './mail';
import type { APIContext } from 'astro';
import { getAdminSupabase } from '../supabase-admin';
import { note } from '../admin/activity';
import { LONG_SESSION } from '../admin/sessions';
import { endSession, resolveCrew, slideCrew, startSession, type Account } from './accounts';
import { forgetDevice, seenDevice } from './devices';

export const COOKIE = 'crew_session';
export const CREW_HOST = 'crew.24fpsstudios.com';

/** One sign-in for every 24FPS address. */
const shared = sharedDomain;
const cookieFor = (request: Request, keep: boolean) =>
  ({ path: '/', httpOnly: true, secure: true, sameSite: 'lax' as const, ...shared(request), ...(keep ? { maxAge: LONG_SESSION } : {}) });

type Ctx = Pick<APIContext, 'cookies' | 'locals' | 'request'>;

export const setup = (locals: any) => ({ env: locals.runtime?.env, db: getAdminSupabase(locals.runtime?.env) });

export async function signedIn({ cookies, locals, request }: Ctx): Promise<Account | null> {
  const token = cookies.get(COOKIE)?.value;
  if (!token) return null;
  const { env, db } = setup(locals);
  const account = await resolveCrew(db, env.SESSIONS, token);
  if (!account) return null;
  // Signed out from another device's Settings.
  if (!await seenDevice(db, account.id, await sidOf(token), agent(request), near(request))) {
    await endSession(env.SESSIONS, token);
    cookies.delete(COOKIE, { path: '/', ...shared(request) });
    return null;
  }
  await note(env, db, 'crew', account.id, token, 'seen', request);
  // A kept session starts again on each use, the cookie with it.
  if (await slideCrew(env.SESSIONS, token)) cookies.set(COOKIE, token, cookieFor(request, true));
  return account;
}

/** A name for one session that is safe to store: the cookie cannot be worked out from it. */
export async function sidOf(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const agent = (request: Request) => request.headers.get('user-agent') ?? '';
/** Town and country as Cloudflare sees them. */
function near(request: Request) {
  const cf = (request as any).cf;
  if (!cf?.country) return '';
  const country = new Intl.DisplayNames(['en'], { type: 'region' }).of(cf.country) ?? cf.country;
  return [cf.city, country].filter(Boolean).join(', ');
}

/** What the safety emails say about where it happened. */
export const about = (request: Request) => ({
  when: new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Accra' }),
  device: device(agent(request)), near: near(request),
});

export async function keepSignedIn({ cookies, locals, request }: Ctx, account: Account, keep: boolean) {
  const { env, db } = setup(locals);
  const token = await startSession(env.SESSIONS, account, keep);
  // A browser this account has not used before is worth an email.
  const before: { dev: string }[] = (await readRow(db, `dev:${account.id}`)) ?? [];
  await seenDevice(db, account.id, await sidOf(token), agent(request), near(request));
  if (before.length && !before.some((d) => d.dev === device(agent(request))))
    await later(locals, mail(env, 'new-signin', { email: account.email, first: account.first }, { user: account.username, ...about(request) }));
  await note(env, db, 'crew', account.id, token, 'in', request);
  cookies.set(COOKIE, token, cookieFor(request, keep));
}

export async function signOut({ cookies, locals, request }: Ctx) {
  const token = cookies.get(COOKIE)?.value;
  if (token) {
    const { env, db } = setup(locals);
    const account = await resolveCrew(db, env.SESSIONS, token);
    if (account) {
      await note(env, db, 'crew', account.id, token, 'out', request);
      await forgetDevice(db, account.id, await sidOf(token));
    }
    await endSession(env.SESSIONS, token);
  }
  cookies.delete(COOKIE, { path: '/', ...shared(request) });
}

export const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
export const refuse = (error: string, status = 400) => reply({ error }, status);

/** Where Crew links point. On localhost and previews it lives under /crew. */
export const crewUrl = (url: URL, path: string) =>
  url.hostname === CREW_HOST || /24fpsstudios\.com$/.test(url.hostname) ? `https://${CREW_HOST}${path}` : `${url.origin}/crew${path === '/' ? '' : path}`;
