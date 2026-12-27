// Continue with Google on Crew. Nobody can sign up: the Google email must belong to an accepted member.

import { findByEmail, getAccount, listAccounts, updateAccount, usernameError, type Account } from './accounts';

export const googleReady = (env: any) => !!(env?.GOOGLE_CLIENT_ID && env?.GOOGLE_CLIENT_SECRET);

export function authorizeUrl(env: any, redirectUri: string, state: string, nonce: string): string {
  const query = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email profile', state, nonce, prompt: 'select_account' });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

/** Swaps the one-time code for Google's signed answer about who this is. */
export async function idToken(env: any, code: string, redirectUri: string): Promise<string | null> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
  });
  if (!res.ok) {
    console.error('[google]', res.status, await res.text());
    return null;
  }
  return ((await res.json()) as { id_token?: string }).id_token ?? null;
}

/** The email in the answer. It came straight from Google over TLS, so what is checked is that it is ours and current. */
export function claims(env: any, token: string, nonce: string, now = new Date()): string | null {
  try {
    const part = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (ch) => ch.charCodeAt(0))));
    const ours = ['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) && c.aud === env.GOOGLE_CLIENT_ID;
    if (!ours || c.nonce !== nonce || c.exp * 1000 < now.getTime() || c.email_verified !== true) return null;
    return String(c.email).trim().toLowerCase();
  } catch {
    return null;
  }
}

type Entered = { ok: true; account: Account; first: boolean } | { ok: false; reason: 'none' | 'removed' | 'off' };

export async function enterWithGoogle(db: any, email: string, chosen: { username?: string }, now = new Date()): Promise<Entered> {
  const account = await findByEmail(db, email);
  if (!account) return { ok: false, reason: 'none' };
  if (account.off) return { ok: false, reason: 'removed' };
  // They disconnected Google in Settings: only connecting it there turns it on again.
  if (account.googleOff) return { ok: false, reason: 'off' };
  const first = !account.joinedAt;
  const patch: Partial<Account> = { google: true };
  if (first) {
    const wanted = String(chosen.username ?? '').trim().toLowerCase().replace(/^@/, '');
    const others = (await listAccounts(db)).filter((a) => a.id !== account.id).map((a) => a.username);
    const kept = wanted && !usernameError(wanted, others);
    Object.assign(patch, { username: kept ? wanted : account.username, pickName: !kept, invite: null, joinedAt: now.toISOString() });
  }
  return { ok: true, first, account: (await updateAccount(db, account.id, patch))! };
}

/** From Settings. Only the Google account with the sign-in email can be connected. */
export async function connectGoogle(db: any, id: string, email: string): Promise<boolean> {
  const account = await getAccount(db, id);
  if (!account || account.email !== email) return false;
  await updateAccount(db, id, { google: true, googleOff: false });
  return true;
}

export async function disconnectGoogle(db: any, id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const account = await getAccount(db, id);
  if (!account?.passwordHash) return { ok: false, error: 'Set a password first, so you still have a way to sign in.' };
  await updateAccount(db, id, { google: false, googleOff: true });
  return { ok: true };
}
