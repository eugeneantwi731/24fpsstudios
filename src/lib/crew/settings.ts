// Crew Settings: what someone wants to hear about, their password, a copy of their
// data, and asking for their account to be deleted.

import { passwordChanged } from '../admin/link';
import { hashPassword, verifyPassword } from '../auth';
import { changeRow } from '../admin/access';
import { getAccount, updateAccount, type Account, type Prefs } from './accounts';
import { listAnnounce } from './announce';
import { listClasses } from './classroom';

export const KEYS = ['challenges', 'feedback', 'replies', 'deadlines', 'announcements', 'anncomments', 'profile', 'prod', 'dues', 'chat', 'work', 'questions', 'mentions', 'grad'];

/** The only emails sent without being asked for: money, deadlines and what a coordinator chooses to email. Account and safety emails have no switch. */
export const EMAIL_ON = ['dues', 'deadlines', 'announcements'];
export const wants = (a: Pick<Account, 'prefs'>, kind: string) => a.prefs?.emails?.[kind] ?? EMAIL_ON.includes(kind);

const switches = (v: unknown) =>
  Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).filter(([k]) => KEYS.includes(k)).map(([k, on]) => [k, !!on]));

export async function savePrefs(db: any, id: string, patch: any): Promise<void> {
  const account = await getAccount(db, id);
  if (!account) return;
  const next: Prefs = { ...account.prefs };
  if (patch?.emails) next.emails = { ...next.emails, ...switches(patch.emails) };
  if (patch?.push) next.push = { ...next.push, ...switches(patch.push) };
  if (patch?.often === 'now' || patch?.often === 'daily') next.often = patch.often;
  for (const k of Object.keys(patch?.ob ?? {}))
    if (/^(cw|dues|tour|ny-\d{4}-(hide|alumni|join))$/.test(k)) next.ob = { ...next.ob, [k]: true };
  for (const k of ['receipts', 'presence', 'startHidden'] as const) if (typeof patch?.[k] === 'boolean') next[k] = patch[k];
  await updateAccount(db, id, { prefs: next });
}

export async function changePassword(db: any, id: string, current: string, next: string): Promise<{ ok: true; account: Account } | { ok: false; error: string }> {
  const account = await getAccount(db, id);
  if (!account) return { ok: false, error: 'Sign in again.' };
  if (account.passwordHash && !(await verifyPassword(current, account.passwordHash))) return { ok: false, error: 'That is not your current password.' };
  if (next.trim().length < 8) return { ok: false, error: 'The new password needs at least 8 characters.' };
  const passwordHash = await hashPassword(next);
  const saved = await updateAccount(db, id, { passwordHash, reset: null, sessionVersion: account.sessionVersion + 1 });
  await passwordChanged(db, 'crew', id, passwordHash);
  return { ok: true, account: saved! };
}

export const askDelete = (db: any, id: string, asked: boolean, now = new Date()) =>
  updateAccount(db, id, { deleteAsked: asked ? now.toISOString() : null });

export async function downloadData(db: any, account: Account, now = new Date()) {
  const ids = [account.id, account.memberId].filter(Boolean) as string[];
  const mine = (uid?: string) => !!uid && ids.includes(uid);
  const [classes, notes] = await Promise.all([listClasses(db, now), listAnnounce(db)]);
  const member = account.memberId ? (await db.from('members').select('*').eq('id', account.memberId).maybeSingle()).data : null;
  return {
    exported: now.toISOString(),
    account: { first: account.first, last: account.last, email: account.email, username: account.username, category: account.cat, programme: account.program, joined: account.joinedAt },
    settings: account.prefs ?? {},
    profile: member,
    work: classes.flatMap((c) => c.subs.filter((s) => mine(s.m)).map((s) => ({ challenge: c.title, sent: s.at, files: s.files.map((f) => f.n), video: s.video?.n ?? null, link: s.link, note: s.text, feedback: s.fb }))),
    classroomMessages: classes.flatMap((c) => c.disc.flatMap((d) => [d, ...(d.replies ?? [])].filter((m) => mine(m.m) && !m.gone).map((m) => ({ challenge: c.title, text: m.text, at: m.at })))),
    announcementComments: notes.flatMap((a) => a.com.filter((c) => mine(c.m)).map((c) => ({ text: c.text, at: c.at }))),
  };
}

/** A confirmed deletion: their work and words go, their profile waits 30 days in Trash. */
export async function removeAccount(db: any, id: string, memberId: string | null, now = new Date()): Promise<void> {
  const ids = [id, memberId].filter(Boolean) as string[];
  const mine = (uid?: string) => !!uid && ids.includes(uid);
  const wipe = (m: any) => (mine(m.m) ? { ...m, gone: true, text: '', img: [], reacts: {} } : m);
  const { data: rows, error } = await db.from('admin_store').select('key, data');
  if (error) throw new Error(error.message);
  for (const r of rows ?? []) {
    if (!String(r.key).startsWith('class:')) continue;
    await changeRow(db, r.key, (c: any) => ({
      ...c,
      subs: c.subs.filter((s: any) => !mine(s.m)),
      pick: c.pick.filter((u: string) => !mine(u)),
      disc: c.disc.map((d: any) => ({ ...wipe(d), replies: (d.replies ?? []).map(wipe) })),
    }));
  }
  if ((rows ?? []).some((r: any) => r.key === 'announcements'))
    await changeRow(db, 'announcements', (all: any[]) => all.map((a) => ({ ...a, com: a.com.filter((c: any) => !mine(c.m)), seen: a.seen.filter((u: string) => !mine(u)) })));
  if (memberId) {
    const { data: member } = await db.from('members').select('*').eq('id', memberId).maybeSingle();
    if (member && !member.deleted_at) await db.from('members').update({ published: false, was_published: member.published, deleted_at: now.toISOString() }).eq('id', memberId);
  }
  for (const key of [`crew:${id}`, `ntf:${id}`, `dev:${id}`, `seen:crew:${id}`]) await db.from('admin_store').delete().eq('key', key);
}
