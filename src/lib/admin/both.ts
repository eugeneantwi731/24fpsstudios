// One sign-in for the admin and Crew: who is the same person on the other side,
// and the admin cookie every 24FPS address can read.

import { readRow } from './access';
import { findByEmail, getAccount } from '../crew/accounts';

/** For the cookie. Localhost and preview links keep it to themselves. */
export const sharedDomain = (request: Request): { domain?: string } =>
  (/(^|\.)24fpsstudios\.com$/.test(new URL(request.url).hostname) ? { domain: '24fpsstudios.com' } : {});

export async function adminByEmail(db: any, email: string) {
  const { data, error } = await db.from('admin_users').select('id, email, session_version, must_change_password');
  if (error) throw new Error(error.message);
  const wanted = email.trim().toLowerCase();
  return (data ?? []).find((u: any) => u.email?.trim().toLowerCase() === wanted) ?? null;
}

/**
 * The same person's account on the other side, or null. Google proves the email, so it is
 * enough on its own. A password only counts for accounts an admin paired (see link.ts).
 */
export async function theOtherSide(db: any, from: 'admin' | 'crew', who: { id: string; email?: string }, google: boolean): Promise<any> {
  const rows = google ? [] : await readRow(db, 'links');
  const pair = (Array.isArray(rows) ? rows : []).find((l: any) => l[from] === who.id);
  if (!google && !pair) return null;
  if (from === 'admin') {
    const account = google ? await findByEmail(db, who.email ?? '') : await getAccount(db, pair.crew);
    return account && account.joinedAt && !account.off ? account : null;
  }
  if (google) return adminByEmail(db, who.email ?? '');
  const { data, error } = await db.from('admin_users').select('id, email, session_version, must_change_password').eq('id', pair.admin).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? null;
}
