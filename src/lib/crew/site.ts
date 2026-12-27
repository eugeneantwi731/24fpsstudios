// Who is signed in, for the website's header and footer. Crew's session is shared
// across the 24FPS addresses, so the website only has to read it.

import { getAdminSupabase } from '../supabase-admin';
import { getAccount, resolveCrew } from './accounts';
import { staffEmails } from './roster';
import { COOKIE, CREW_HOST } from './web';

export interface SiteViewer { name: string; username: string; initials: string; photo: string; staff: boolean }

export async function siteViewer(env: any, cookies: any): Promise<SiteViewer | null> {
  const token = cookies.get(COOKIE)?.value;
  if (!token || !env?.SESSIONS) return null;
  try {
    const db = getAdminSupabase(env);
    const found = await resolveCrew(db, env.SESSIONS, token);
    if (!found) return null;
    const account = (await getAccount(db, found.id))!;
    const name = `${account.first} ${account.last}`.trim();
    return {
      name, username: account.username, photo: await photoOf(db, account),
      initials: `${account.first[0] ?? ''}${account.last[0] ?? ''}`.toUpperCase(),
      staff: (await staffEmails(db)).has(account.email.toLowerCase()),
    };
  } catch (err) {
    // The header must never take a page down.
    console.error('[site viewer]', err);
    return null;
  }
}

/** The photo they set in the admin, or else the one on their Team profile. Never worth losing the header over. */
async function photoOf(db: any, account: { email: string; memberId: string | null }): Promise<string> {
  try {
    const email = account.email.toLowerCase();
    const admins = (await db.from('admin_users').select('email, photo_url')).data ?? [];
    const own = admins.find((u: any) => String(u.email ?? '').toLowerCase() === email)?.photo_url;
    if (own) return own;
    const members = (await db.from('members').select('id, email, photo_url, deleted_at')).data ?? [];
    const live = members.filter((m: any) => !m.deleted_at);
    const mine = live.find((m: any) => m.id === account.memberId) ?? live.find((m: any) => String(m.email ?? '').toLowerCase() === email);
    return mine?.photo_url ?? '';
  } catch (err) {
    console.error('[site viewer photo]', err);
    return '';
  }
}

/** Where Crew lives from here: its own address when live, a folder while developing. */
export const crewBase = (host: string) => (host.endsWith('24fpsstudios.com') ? `https://${CREW_HOST}` : '/crew');
export const signInHref = (url: URL) =>
  `${crewBase(url.hostname)}/?back=${encodeURIComponent(url.origin + url.pathname)}`;
