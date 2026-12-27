// A Crew member with no admin role who tries to get into the admin. Every try is
// kept for a day; on the third the admins are told, once.

import { changeRow } from './access';
import { paragraphs, sendEmail } from './email';
import { listAccounts, type Account } from '../crew/accounts';

export const TRIES_BEFORE_TELLING = 3;
export const MEMBER_MESSAGE = 'The admin is for coordinators. Your account is for Crew: sign in at crew.24fpsstudios.com.';

export async function memberTried(db: any, who: { name: string; email: string }, send: (to: string, subject: string, body: string) => Promise<unknown>, now = new Date()): Promise<void> {
  let count = 0;
  await changeRow(db, 'admin-tries', (all: Record<string, number[]> | undefined) => {
    const kept = Object.fromEntries(Object.entries(all ?? {})
      .map(([email, times]) => [email, times.filter((t) => now.getTime() - t < 86_400_000)] as const)
      .filter(([, times]) => times.length));
    const mine = [...(kept[who.email] ?? []), now.getTime()].slice(-20);
    count = mine.length;
    return { ...kept, [who.email]: mine };
  });
  console.warn('[admin] a member tried to sign in', who.email, count);
  if (count !== TRIES_BEFORE_TELLING) return;
  const { data } = await db.from('admin_users').select('email, role');
  const body = `${who.name} (${who.email}) has tried to sign in to the admin ${TRIES_BEFORE_TELLING} times today. Their account is a Crew account, so they were not let in.`;
  for (const u of (data ?? []).filter((u: any) => u.email && (u.role === 'main_admin' || u.role === 'admin')))
    await send(u.email, `${who.name} keeps trying to sign in to the admin`, body);
}

/** The Crew account behind what was typed, if there is one. */
export const crewAccountFor = async (db: any, typed: string): Promise<Account | undefined> =>
  (await listAccounts(db)).find((a) => !a.off && (a.email === typed || a.username === typed));

/** Logs the try and emails the admins when it is time. A failure here never changes the answer given. */
export async function noteMemberTry(env: any, db: any, account: Account): Promise<void> {
  try {
    await memberTried(db, { name: `${account.first} ${account.last}`.trim(), email: account.email }, (to, subject, body) => sendEmail(env, { to, subject, html: paragraphs(body) }));
  } catch (err) {
    console.error('[member try]', err);
  }
}
