// What the admin sees and does about someone's Crew account.

import { listAccounts, removeInvite, invite, requestReset, setAccess, updateAccount, type Account } from './accounts';
import { removeAccount } from './settings';
import { crewEmail } from './email';
import { heading, layout, button, paragraphs, sendEmail, ACCOUNTS_FROM } from '../admin/email';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const lower = (v: unknown) => String(v ?? '').trim().toLowerCase();

/** The account as the design's screens describe it. */
export function crewStatus(accounts: Account[], person: { uid: string; email?: string }, now = new Date()) {
  const a = accounts.find((x) => x.memberId === person.uid) ?? accounts.find((x) => x.email === lower(person.email));
  if (!a) return null;
  const delReq = a.deleteAsked ? { delReq: day(a.deleteAsked) } : {};
  if (a.off) return { st: a.joinedAt ? 'joined' : 'sent', how: 'password', off: day(a.offAt ?? now.toISOString()), on: '', until: '', via: '' };
  if (a.joinedAt) return { st: 'joined', how: a.google ? (a.passwordHash ? 'both' : 'google') : 'password', on: day(a.joinedAt), ...delReq };
  // A link made but not yet passed to anyone.
  if (!a.invite?.via) return null;
  const live = Date.parse(a.invite.expires) > now.getTime();
  return { st: live ? 'sent' : 'expired', via: a.invite.via || 'email', on: day(a.invite.sentAt), until: day(a.invite.expires) };
}

export interface Person { email: string; first: string; last: string; cat: string; program?: string; grad?: string; memberId?: string | null }
type Result = { ok: true } | { ok: false; error: string };
interface Send { secret: string; via?: string; link: string; subject?: string; text?: string }

/** The coordinator's own words when they wrote some, with the link as a button. */
function mail(env: any, person: Person, kind: 'invite' | 'reset', send: Send) {
  if (!send.text?.trim()) return crewEmail(env, kind, person, send.link);
  const body = heading(kind === 'invite' ? 'Welcome to the 24fps Crew' : 'Reset your password')
    + paragraphs(send.text) + button(send.link, kind === 'invite' ? 'Join the Crew' : 'Set a new password');
  return sendEmail(env, { to: person.email, subject: send.subject?.trim() || 'Your 24fps Crew account', html: layout(body, { name: '24fps', roleLine: 'Decode Animation Lab' }), from: ACCOUNTS_FROM });
}

/** Remembers the link the coordinator is sharing and, when they chose email, sends it. */
export async function share(db: any, env: any, kind: 'invite' | 'reset', person: Person, send: Send): Promise<Result> {
  const byEmail = send.via === 'email';
  let made: Account | null = null;
  if (kind === 'invite') {
    // An emailed invite is only marked as sent once the email has gone.
    const res = await invite(db, person, new Date(), { secret: send.secret, via: byEmail ? undefined : send.via });
    if (!res.ok) return res;
    made = res.account;
  } else if (!await requestReset(db, person.email, new Date(), send.secret)) {
    return { ok: false, error: 'They do not have a Crew account to reset.' };
  }
  if (!byEmail) return { ok: true };
  const sent = await mail(env, person, kind, send);
  if (!sent.ok) return { ok: false, error: 'The email could not be sent. Please try again in a minute.' };
  if (made?.invite) await updateAccount(db, made.id, { invite: { ...made.invite, via: 'email' } });
  return { ok: true };
}

/** People invited from Team who have no profile yet. */
export async function invited(accounts: Account[], known: string[]) {
  const taken = new Set(known.map(lower));
  return accounts.filter((a) => !a.memberId && !a.joinedAt && !a.off && a.invite && !taken.has(a.email))
    .map((a) => ({ id: a.id, first: a.first, other: '', last: a.last, email: a.email, phone: '', cat: a.cat }));
}

/** Takes back an invite nobody has used. */
export async function uninvite(db: any, id: string): Promise<Result> {
  const a = (await listAccounts(db)).find((x) => x.id === id);
  if (!a || a.joinedAt || a.memberId) return { ok: false, error: 'That invite is not there any more.' };
  await removeInvite(db, id);
  return { ok: true };
}

/** A coordinator's answer to someone who asked for their account to be deleted. */
export async function answerDelete(db: any, accounts: Account[], person: { uid: string; email?: string }, remove: boolean): Promise<Result> {
  const a = accounts.find((x) => x.memberId === person.uid) ?? accounts.find((x) => x.email === lower(person.email));
  if (!a?.deleteAsked) return { ok: false, error: 'They have not asked for their account to be deleted.' };
  if (remove) await removeAccount(db, a.id, person.uid);
  else await updateAccount(db, a.id, { deleteAsked: null });
  return { ok: true };
}

export async function turnAccess(db: any, accounts: Account[], person: { uid: string; email?: string }, on: boolean): Promise<Result> {
  const a = accounts.find((x) => x.memberId === person.uid) ?? accounts.find((x) => x.email === lower(person.email));
  return a && await setAccess(db, a.id, on) ? { ok: true } : { ok: false, error: 'They do not have a Crew account yet.' };
}
