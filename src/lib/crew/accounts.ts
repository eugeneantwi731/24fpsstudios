// Crew member accounts. Each is one server-only row in admin_store ("crew:<id>"),
// so two people changing their own account never overwrite each other.

import { passwordChanged } from '../admin/link';
import { hashPassword, verifyPassword } from '../auth';
import { LONG_SESSION, SHORT_SESSION, slide, type KvStore } from '../admin/sessions';

export const INVITE_DAYS = 7;
export const RESET_HOURS = 24;
export const RENAME_DAYS = 30;
const WRONG_TRIES = 5;
const WAIT_SECONDS = 900;
const RESERVED = ['admin', 'crew', '24fps', 'support', 'info', 'team', 'help', 'coordinator'];
const DAY = 86_400_000;

export interface Prefs {
  emails?: Record<string, boolean>; push?: Record<string, boolean>; often?: 'now' | 'daily';
  receipts?: boolean; presence?: boolean;
  /** Start here: what they have looked at, and whether they hid it. */
  ob?: Record<string, boolean>; startHidden?: boolean;
}

export interface Account {
  id: string;
  email: string;
  first: string;
  last: string;
  username: string;
  cat: string;
  program: string;
  grad: string;
  passwordHash: string | null;
  /** Google is connected for signing in. */
  google?: boolean;
  sessionVersion: number;
  /** Their profile on the Team page, once there is one. */
  memberId: string | null;
  /** A profile waiting for approval. */
  submissionId: string | null;
  invite: { hash: string; expires: string; sentAt: string; via?: string } | null;
  reset: { hash: string; expires: string } | null;
  /** A new sign-in email waiting for its link to be used. */
  /** Joined with Google and not yet chosen a username. */
  pickName?: boolean;
  /** Disconnected in Settings, so Continue with Google does not let them in. */
  googleOff?: boolean;
  emailChange?: { to: string; hash: string; expires: string; version: number } | null;
  joinedAt: string | null;
  renamedAt: string | null;
  off: boolean;
  offAt?: string | null;
  prefs?: Prefs;
  /** When they asked for their account to be deleted; a coordinator decides. */
  deleteAsked?: string | null;
}

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });
const clean = (email: string) => String(email ?? '').trim().toLowerCase();
const key = (id: string) => `crew:${id}`;

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const SECRET = /^[0-9a-f]{32,80}$/;
export const newSecret = () => `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '');

async function row(db: any, id: string): Promise<{ data: Account; version: number } | null> {
  const { data, error } = await db.from('admin_store').select('data, version').eq('key', key(id)).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function listAccounts(db: any): Promise<Account[]> {
  const { data, error } = await db.from('admin_store').select('key, data');
  if (error) throw new Error(error.message);
  return (data ?? []).filter((r: any) => String(r.key).startsWith('crew:')).map((r: any) => r.data as Account);
}

export const getAccount = async (db: any, id: string) => (await row(db, id))?.data ?? null;
export const findByEmail = async (db: any, email: string) => (await listAccounts(db)).find((a) => a.email === clean(email)) ?? null;

/** The account someone means by what they typed: its email, or its username. */
export async function findByLogin(db: any, who: string) {
  const wanted = clean(who);
  const all = await listAccounts(db);
  return all.find((a) => a.email === wanted) ?? all.find((a) => a.username && a.username.toLowerCase() === wanted.replace(/^@/, '')) ?? null;
}

async function save(db: any, account: Account): Promise<Account> {
  const before = await row(db, account.id);
  const next = { key: key(account.id), data: account, version: (before?.version ?? 0) + 1, updated_at: new Date().toISOString() };
  const written = before
    ? await db.from('admin_store').update(next).eq('key', next.key)
    : await db.from('admin_store').insert(next);
  if (written.error) throw new Error(written.error.message);
  return account;
}
export const updateAccount = async (db: any, id: string, patch: Partial<Account>) => {
  const account = await getAccount(db, id);
  return account ? save(db, { ...account, ...patch }) : null;
};

export function usernameError(name: string, taken: Iterable<string>): string | null {
  if (!/^[a-z0-9._]{3,20}$/.test(name)) return 'Usernames are 3 to 20 small letters, numbers, dots or underscores.';
  if (RESERVED.includes(name) || new Set(taken).has(name)) return `@${name} is taken.`;
  return null;
}

/** A few usernames to pick from when setting up, the nickname among them. */
export function usernameIdeas(first: string, last: string, nick: string, taken: Iterable<string>): string[] {
  const word = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const one = word(first.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '').split(/\s+/)[0] ?? ''), family = word(last.split(/\s+/).pop() ?? '');
  const used = new Set(taken);
  return [...new Set([`${one}${family}`, word(nick), `${one}.${family}`, one])].filter((name) => !usernameError(name, used)).slice(0, 4);
}

function suggest(first: string, last: string, taken: Set<string>): string {
  const word = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const base = (word(first.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '').split(/\s+/)[0] ?? '') + word(last.split(/\s+/).pop() ?? '')).slice(0, 18) || 'member';
  let name = base;
  for (let n = 2; name.length < 3 || RESERVED.includes(name) || taken.has(name); n++) name = `${base}${n}`;
  return name;
}

export async function invite(
  db: any,
  who: { email: string; first: string; last: string; cat: string; program?: string; grad?: string; memberId?: string | null; id?: string },
  now = new Date(),
  link: { secret?: string; via?: string } = {},
): Promise<{ ok: true; token: string; account: Account } | Fail> {
  const email = clean(who.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('This email address does not look right.');
  const all = await listAccounts(db);
  const old = all.find((a) => a.email === email);
  if (old?.off) return fail('Their Crew access is off. Turn it back on first.');
  if (old?.joinedAt) return fail('They already have a Crew account.');
  const id = old?.id ?? who.id ?? crypto.randomUUID();
  const secret = link.secret || newSecret();
  if (!SECRET.test(secret)) return fail('That link is not valid.');
  const account: Account = {
    id, email,
    first: who.first.trim(), last: who.last.trim(), cat: who.cat,
    program: who.program?.trim() ?? '', grad: who.grad ?? '',
    username: old?.username ?? suggest(who.first, who.last, new Set(all.map((a) => a.username))),
    passwordHash: null, sessionVersion: old?.sessionVersion ?? 1,
    memberId: who.memberId ?? old?.memberId ?? null, submissionId: old?.submissionId ?? null,
    invite: { hash: await sha256(secret), expires: new Date(now.getTime() + INVITE_DAYS * DAY).toISOString(), sentAt: now.toISOString(), via: link.via },
    reset: null, joinedAt: null, renamedAt: null, off: false,
  };
  await save(db, account);
  // An invite sent to an address since corrected is taken back.
  for (const stale of all.filter((a) => account.memberId && a.memberId === account.memberId && a.id !== id && !a.joinedAt)) await removeInvite(db, stale.id);
  return { ok: true, token: secret, account };
}

async function fromToken(db: any, token: string, kind: 'invite' | 'reset', now: Date): Promise<Account | null> {
  if (!SECRET.test(String(token ?? ''))) return null;
  const hash = await sha256(token);
  const account = (await listAccounts(db)).find((a) => a[kind]?.hash === hash);
  if (!account || account.off || Date.parse(account[kind]!.expires) <= now.getTime()) return null;
  // Their email on the Team page was changed after this invite went out, so it may be in the wrong hands.
  if (kind === 'invite' && account.memberId) {
    const { data, error } = await db.from('members').select('email').eq('id', account.memberId).maybeSingle();
    if (error) throw new Error(error.message);
    if (data?.email && clean(data.email) !== account.email) return null;
  }
  return account;
}

export const openInvite = (db: any, token: string, now = new Date()) => fromToken(db, token, 'invite', now);
export const openReset = (db: any, token: string, now = new Date()) => fromToken(db, token, 'reset', now);

export async function acceptInvite(db: any, token: string, chosen: { username: string; password: string }, now = new Date()): Promise<{ ok: true; account: Account } | Fail> {
  const account = await openInvite(db, token, now);
  if (!account) return fail('This invite has run out.');
  const username = chosen.username.trim().toLowerCase().replace(/^@/, '');
  const others = (await listAccounts(db)).filter((a) => a.id !== account.id).map((a) => a.username);
  const bad = usernameError(username, others);
  if (bad) return fail(bad);
  if (chosen.password.trim().length < 8) return fail('Use at least 8 characters.');
  return { ok: true, account: await save(db, { ...account, username, passwordHash: await hashPassword(chosen.password), invite: null, joinedAt: now.toISOString() }) };
}

export async function signIn(db: any, kv: KvStore, email: string, password: string):
  Promise<{ ok: true; account: Account } | { ok: false; reason: 'wrong' | 'wait' | 'removed' }> {
  const account = await findByLogin(db, email);
  // Counted against the account, so switching between its email and username buys no extra tries.
  const counter = `crew:wrong:${account?.email ?? clean(email)}`;
  const tries = Number(await kv.get(counter)) || 0;
  if (tries >= WRONG_TRIES) return { ok: false, reason: 'wait' };
  const right = await verifyPassword(password, account?.passwordHash ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`);
  if (!account?.passwordHash || !right) {
    await kv.put(counter, String(tries + 1), { expirationTtl: WAIT_SECONDS });
    return { ok: false, reason: 'wrong' };
  }
  // Said only to someone who knows the password, so it never reveals who has an account.
  if (account.off) return { ok: false, reason: 'removed' };
  await kv.delete(counter);
  return { ok: true, account };
}

const sessionKey = (token: string) => `crew:session:${token}`;

export async function startSession(kv: KvStore, account: Account, keep: boolean): Promise<string> {
  const token = crypto.randomUUID();
  await kv.put(sessionKey(token), JSON.stringify({ id: account.id, version: account.sessionVersion, keep, at: Date.now() }), { expirationTtl: keep ? LONG_SESSION : SHORT_SESSION });
  return token;
}
export const slideCrew = (kv: KvStore, token: string) => slide(kv, sessionKey(token));
export const endSession = (kv: KvStore, token: string) => kv.delete(sessionKey(token));

export async function resolveCrew(db: any, kv: KvStore, token: string): Promise<Account | null> {
  const raw = await kv.get(sessionKey(token));
  if (!raw) return null;
  const { id, version } = JSON.parse(raw);
  const account = await getAccount(db, id);
  return account && !account.off && account.sessionVersion === version ? account : null;
}

export async function setAccess(db: any, id: string, on: boolean): Promise<boolean> {
  const account = await getAccount(db, id);
  if (!account) return false;
  await save(db, { ...account, off: !on, offAt: on ? null : new Date().toISOString(), sessionVersion: account.sessionVersion + 1, invite: null, reset: null });
  return true;
}

/** Null when there is nobody to send it to. Callers answer the same either way. */
export async function requestReset(db: any, email: string, now = new Date(), given?: string): Promise<{ token: string; account: Account } | null> {
  const account = await findByLogin(db, email);
  if (!account || account.off || !account.joinedAt) return null;
  const secret = given && SECRET.test(given) ? given : newSecret();
  await save(db, { ...account, reset: { hash: await sha256(secret), expires: new Date(now.getTime() + RESET_HOURS * 3_600_000).toISOString() } });
  return { token: secret, account };
}

export async function useReset(db: any, token: string, password: string, now = new Date()): Promise<{ ok: true } | Fail> {
  const account = await openReset(db, token, now);
  if (!account) return fail('This link has run out.');
  if (password.trim().length < 8) return fail('Use at least 8 characters.');
  const passwordHash = await hashPassword(password);
  await save(db, { ...account, passwordHash, reset: null, sessionVersion: account.sessionVersion + 1 });
  await passwordChanged(db, 'crew', account.id, passwordHash);
  return { ok: true };
}

/** The first choice after joining with Google. It is not a rename, so there is no wait afterwards. */
export async function chooseFirstUsername(db: any, id: string, name: string): Promise<{ ok: true } | Fail> {
  const all = await listAccounts(db);
  const account = all.find((a) => a.id === id);
  if (!account?.pickName) return fail('You already have a username. Change it in Settings.');
  const username = name.trim().toLowerCase().replace(/^@/, '');
  const bad = usernameError(username, all.filter((a) => a.id !== id).map((a) => a.username));
  if (bad) return fail(bad);
  await updateAccount(db, id, { username, pickName: false });
  return { ok: true };
}

export async function changeUsername(db: any, id: string, name: string, now = new Date()): Promise<{ ok: true } | Fail> {
  const all = await listAccounts(db);
  const account = all.find((a) => a.id === id);
  if (!account) return fail('That account is no longer there.');
  const username = name.trim().toLowerCase().replace(/^@/, '');
  if (username === account.username) return { ok: true };
  if (account.renamedAt && now.getTime() - Date.parse(account.renamedAt) < RENAME_DAYS * DAY) return fail('You can change your username once every 30 days.');
  const bad = usernameError(username, all.filter((a) => a.id !== id).map((a) => a.username));
  if (bad) return fail(bad);
  await save(db, { ...account, username, renamedAt: now.toISOString() });
  return { ok: true };
}

/** An invite that was never used leaves nothing behind. */
export async function removeInvite(db: any, id: string): Promise<void> {
  const { error } = await db.from('admin_store').delete().eq('key', `crew:${id}`);
  if (error) throw new Error(error.message);
}
