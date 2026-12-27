// The Crew member looking at a members-only form, read from the sign-in Crew
// shares with the website. Unlike the header, a failure here keeps the form shut.

import { getAdminSupabase } from '../supabase-admin';
import { resolveCrew } from '../crew/accounts';
import { COOKIE } from '../crew/web';

export interface FormMember { id: string; first: string; last: string; email: string; alumni: boolean }

export async function formMember(env: any, cookies: any): Promise<FormMember | null> {
  const token = cookies.get(COOKIE)?.value;
  if (!token || !env?.SESSIONS) return null;
  const db = getAdminSupabase(env);
  const account = await resolveCrew(db, env.SESSIONS, token);
  if (!account) return null;
  const { data } = account.memberId ? await db.from('members').select('category').eq('id', account.memberId).maybeSingle() : { data: null };
  return { id: account.id, first: account.first, last: account.last, email: account.email, alumni: ((data as any)?.category ?? account.cat) === 'alumni' };
}
