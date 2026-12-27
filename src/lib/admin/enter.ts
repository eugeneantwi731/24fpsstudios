// Opening and closing the admin session, and bringing the other side along.

import type { APIContext } from 'astro';
import { keepSignedIn, setup, signOut } from '../crew/web';
import { note } from './activity';
import { sharedDomain, theOtherSide } from './both';
import { createSession, destroySession, LONG_SESSION, readSession } from './sessions';

type Ctx = Pick<APIContext, 'cookies' | 'locals' | 'request'>;

export const ADMIN_COOKIE = 'admin_session';

export const adminCookie = (request: Request, keep: boolean) =>
  ({ path: '/', httpOnly: true, secure: true, sameSite: 'lax' as const, ...sharedDomain(request), ...(keep ? { maxAge: LONG_SESSION } : {}) });

/** Removes the cookie from before it was shared, which would otherwise be read first. */
export function dropOldCookie(response: Response, request: Request): Response {
  if (sharedDomain(request).domain) response.headers.append('Set-Cookie', `${ADMIN_COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`);
  return response;
}

export async function openAdmin({ cookies, locals, request }: Ctx, user: { id: string; session_version: number }, keep: boolean) {
  const { env, db } = setup(locals);
  const token = await createSession(env.SESSIONS, user, keep);
  await db.from('admin_users').update({ last_sign_in: new Date().toISOString() }).eq('id', user.id);
  await note(env, db, 'admin', user.id, token, 'in', request);
  cookies.set(ADMIN_COOKIE, token, adminCookie(request, keep));
}

export async function closeAdmin({ cookies, locals, request }: Ctx) {
  const token = cookies.get(ADMIN_COOKIE)?.value;
  if (!token) return;
  const { env, db } = setup(locals);
  const session = await readSession(env.SESSIONS, token);
  if (session) await note(env, db, 'admin', session.userId, token, 'out', request);
  await destroySession(env.SESSIONS, token);
  cookies.delete(ADMIN_COOKIE, { path: '/', ...sharedDomain(request) });
}

/** After one side signs in, signs the same person into the other. A failure here never undoes the first. */
export async function openOther(ctx: Ctx, from: 'admin' | 'crew', who: { id: string; email?: string }, google: boolean, keep: boolean) {
  try {
    const other = await theOtherSide(setup(ctx.locals).db, from, who, google);
    if (!other) return;
    if (from === 'admin') await keepSignedIn(ctx, other, keep);
    else await openAdmin(ctx, other, keep);
  } catch (err) {
    console.error('[sign-in]', err);
  }
}

export async function signOutEverywhere(ctx: Ctx) {
  await signOut(ctx);
  await closeAdmin(ctx);
}
