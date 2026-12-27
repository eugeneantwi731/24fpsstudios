// Who is signed in, for the website's header and footer. Crew's session is shared
// across the 24fps addresses, so the website only has to read it.

import { getAdminSupabase } from '../supabase-admin';
import { getAccount, resolveCrew } from './accounts';
import { staffEmails } from './roster';
import { COOKIE, CREW_HOST } from './web';

export interface SiteViewer { name: string; username: string; initials: string; staff: boolean }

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
      name, username: account.username,
      initials: `${account.first[0] ?? ''}${account.last[0] ?? ''}`.toUpperCase(),
      staff: (await staffEmails(db)).has(account.email.toLowerCase()),
    };
  } catch (err) {
    // The header must never take a page down.
    console.error('[site viewer]', err);
    return null;
  }
}

/** Where Crew lives from here: its own address when live, a folder while developing. */
export const crewBase = (host: string) => (host.endsWith('24fpsstudios.com') ? `https://${CREW_HOST}` : '/crew');
export const signInHref = (url: URL) =>
  `${crewBase(url.hostname)}/?back=${encodeURIComponent(url.origin + url.pathname)}`;
