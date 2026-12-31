// People who can sign in: the rules behind "People and access" and "Your account".

import { hashPassword, verifyPassword } from '../auth';
import { linkCrew, passwordChanged } from './link';
import { canManage, isAdmin, type Role } from './permissions';
import { issueToken, voidTokens } from './tokens';
import { accountEmail, sendEmail } from './email';
import { diff, type Change } from './diff';
import { upload } from './team';
import { record, registerUndo } from './history';
import { changeRow, readRow } from './access';

interface Actor { id: string; role: Role }
interface Env { BREVO_API_KEY?: string; ADMIN_BASE_URL?: string }
export type FieldError = [field: string, message: string];
type Failure = { ok: false; status: number; error: string; fields?: FieldError[] };
type Result<T = {}> = ({ ok: true } & T) | Failure;

const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BAD_MAIL = 'This email address does not look right.';
const BAD_NAME = 'A username can use letters, numbers, dots and dashes.';
const USERNAME = /^[a-z0-9._-]{2,30}$/i;
const SHORT = 'The new password needs at least 8 characters.';

const fail = (status: number, error: string, fields?: FieldError[]): Failure => ({ ok: false, status, error, fields });
const invalid = (fields: FieldError[]) => fail(400, fields[0][1], fields);
const forbidden = () => fail(403, 'You do not have access to do that.');
const clean = (v: unknown) => String(v ?? '').trim();
const assignable = (role: unknown): role is 'admin' | 'editor' => role === 'admin' || role === 'editor';

const load = async (db: any, id: string) => (await db.from('admin_users').select('*').eq('id', id).maybeSingle()).data;
const taken = async (db: any, column: 'username' | 'email', value: string, ownId?: string) => {
  const { data } = await db.from('admin_users').select('id').eq(column, value).maybeSingle();
  return Boolean(data && data.id !== ownId);
};
const must = async (query: PromiseLike<{ error: any }>) => {
  const { error } = await query;
  if (error) throw new Error(error.message);
};

export interface NewPerson { name: string; username: string; email?: string; role: string; firstPassword?: string }

export function validatePerson(input: NewPerson): FieldError[] {
  const name = clean(input.name), username = clean(input.username), email = clean(input.email);
  const errors: FieldError[] = [];
  if (!name || !username) errors.push([name ? 'username' : 'name', 'Add a full name and a username.']);
  else if (!USERNAME.test(username)) errors.push(['username', BAD_NAME]);
  if (email && !MAIL.test(email)) errors.push(['email', BAD_MAIL]);
  return errors;
}

async function sendLink(db: any, env: Env, actorId: string, person: any, kind: 'invite' | 'reset'): Promise<boolean> {
  // Without the admin's address the link would be dead.
  if (!env.ADMIN_BASE_URL) return false;
  const sender = await load(db, actorId);
  const token = await issueToken(db, person.id, kind);
  const mail = accountEmail(kind, {
    first: (person.name || person.username).split(' ')[0],
    user: person.username,
    role: person.role,
    by: sender?.name || sender?.username || 'An admin',
    link: `${env.ADMIN_BASE_URL}/${kind}?token=${token}`,
    byAdmin: kind === 'reset',
    sender: { name: sender?.name || '24FPS', roleLine: sender?.role_line || 'Admin' },
  });
  const sent = await sendEmail(env, { to: person.email, ...mail });
  if (!sent.ok) console.error('[people] email not sent:', sent.error);
  return sent.ok;
}

const entry = (actor: Actor, person: any, summary: string, changes: Change[], noUndoReason?: string) =>
  ({ userId: actor.id, section: 'Settings', itemType: 'person', itemId: person.id, summary, changes, noUndoReason });

export async function addPerson(db: any, env: Env, actor: Actor, input: NewPerson): Promise<Result<{ id: string; emailSent: boolean }>> {
  if (!isAdmin(actor.role)) return forbidden();
  // A Coordinator is stored as an editor; what they may do without asking is kept with the access rules.
  const coordinator = input.role === 'coordinator';
  if (coordinator) input = { ...input, role: 'editor' };
  if (!assignable(input.role)) return fail(400, 'Choose a role.');
  const errors = validatePerson(input);
  if (errors.length) return invalid(errors);
  const username = clean(input.username).toLowerCase();
  const email = clean(input.email).toLowerCase() || null;
  const first = String(input.firstPassword ?? '');
  if (!email && first.trim().length < 8) return invalid([['firstPassword', SHORT]]);
  if (await taken(db, 'username', username)) return fail(409, 'That username is taken.', [['username', 'That username is taken.']]);
  if (email && (await taken(db, 'email', email))) return fail(409, 'That email is already in use.', [['email', 'That email is already in use.']]);

  const { data: person, error } = await db.from('admin_users').insert({
    username,
    name: clean(input.name),
    email,
    role: input.role,
    // With an email, nobody knows the password until the invite is used.
    password_hash: await hashPassword(email ? crypto.randomUUID() : first),
    must_change_password: !email,
    session_version: 1,
    created_by: actor.id,
  }).select('*').single();
  if (error) throw new Error(error.message);

  // Already in Crew: same password, so nothing to send.
  const linked = email ? await linkCrew(db, person.id, email) : false;
  const emailSent = email && !linked ? await sendLink(db, env, actor.id, coordinator ? { ...person, role: 'coordinator' } : person, 'invite') : false;
  await record(db, entry(actor, person, `added ${person.name} as ${coordinator ? 'a coordinator' : input.role === 'admin' ? 'an admin' : 'an editor'}`, [], 'Remove the person instead.'));
  return { ok: true, id: person.id, emailSent };
}

async function target(db: any, actor: Actor, id: string) {
  if (!isAdmin(actor.role)) return forbidden();
  const person = await load(db, id);
  if (!person) return fail(404, 'That person no longer exists.');
  return canManage(actor, person) ? { ok: true as const, person } : forbidden();
}

export async function updatePerson(db: any, actor: Actor, id: string, input: { name?: string; username?: string; email?: string; role?: string }): Promise<Result> {
  const found = await target(db, actor, id);
  if (!found.ok) return found;
  const { person } = found;
  const patch: Record<string, unknown> = {};

  if (input.role !== undefined && input.role !== person.role) {
    if (!assignable(input.role) || person.role === 'main_admin' || actor.id === id) return fail(403, 'That role cannot be changed.');
    patch.role = input.role;
  }
  if (input.name !== undefined) {
    if (!clean(input.name)) return invalid([['name', 'Add your name.']]);
    patch.name = clean(input.name);
  }
  if (input.username !== undefined) {
    const username = clean(input.username).toLowerCase();
    if (!USERNAME.test(username)) return invalid([['username', BAD_NAME]]);
    if (await taken(db, 'username', username, id)) return fail(409, 'That username is taken.', [['username', 'That username is taken.']]);
    patch.username = username;
  }
  if (input.email !== undefined) {
    const email = clean(input.email).toLowerCase() || null;
    if (email && !MAIL.test(email)) return invalid([['email', BAD_MAIL]]);
    if (email && (await taken(db, 'email', email, id))) return fail(409, 'That email is already in use.', [['email', 'That email is already in use.']]);
    patch.email = email;
  }

  const changes = diff(person, patch);
  if (!changes.length) return { ok: true };
  await must(db.from('admin_users').update(patch).eq('id', id));
  // A link sent to the old address must not outlive it.
  if (changes.some((c) => c.field === 'email')) await voidTokens(db, id);
  // Email changes are kept apart: undoing one would quietly move where reset links go.
  await record(db, entry(actor, person, `changed ${person.name || person.username}`, changes.filter((c) => c.field !== 'email')));
  const mail = changes.filter((c) => c.field === 'email');
  if (mail.length) await record(db, entry(actor, person, `changed the email for ${person.name || person.username}`, mail, 'Email changes cannot be undone.'));
  return { ok: true };
}

/** With an email: send a reset link. Without one: set a new first password. */
export async function resetPerson(db: any, env: Env, actor: Actor, id: string, firstPassword?: string): Promise<Result<{ emailSent: boolean }>> {
  const found = await target(db, actor, id);
  if (!found.ok) return found;
  const { person } = found;
  const session_version = person.session_version + 1; // signs them out everywhere
  let emailSent = false;

  if (person.email) {
    emailSent = await sendLink(db, env, actor.id, person, 'reset');
    if (!emailSent) return fail(502, 'The reset email could not be sent. Nothing was changed.');
    await must(db.from('admin_users').update({ password_hash: await hashPassword(crypto.randomUUID()), session_version }).eq('id', id));
    await voidTokens(db, id, 'reset');
  } else {
    if (String(firstPassword ?? '').trim().length < 8) return invalid([['firstPassword', SHORT]]);
    await must(db.from('admin_users').update({ password_hash: await hashPassword(firstPassword!), must_change_password: true, session_version }).eq('id', id));
    await voidTokens(db, id);
  }
  await record(db, entry(actor, person, `reset the password for ${person.name || person.username}`, [], 'A password reset cannot be undone.'));
  return { ok: true, emailSent };
}

export async function resendInvite(db: any, env: Env, actor: Actor, id: string): Promise<Result<{ emailSent: boolean }>> {
  const found = await target(db, actor, id);
  if (!found.ok) return found;
  if (!found.person.email) return fail(400, 'This person has no email address.');
  if (found.person.last_sign_in) return fail(400, 'This person has already signed in. Reset the password instead.');
  return { ok: true, emailSent: await sendLink(db, env, actor.id, found.person, 'invite') };
}

export async function removePerson(db: any, actor: Actor, id: string): Promise<Result> {
  const found = await target(db, actor, id);
  if (!found.ok) return found;
  const { person } = found;
  if (actor.id === id || person.role === 'main_admin') return fail(403, 'This account cannot be removed.');
  // Kept so that signing in can tell them plainly, instead of "wrong password".
  const { data: gone, error } = await db.from('admin_users').select('username, email, password_hash').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  await changeRow(db, 'removed-people', (list) => [gone, ...(list ?? []).filter((x: any) => x.username !== gone.username)].slice(0, 100));
  await must(db.from('admin_users').delete().eq('id', id));
  await record(db, entry(actor, person, `removed ${person.name || person.username}`, [], 'A removed person has to be added again.'));
  return { ok: true };
}

/** Only someone who knows the old password is told the account was removed. */
export async function wasRemoved(db: any, login: string, password: string): Promise<boolean> {
  const mine = ((await readRow(db, 'removed-people')) ?? []).find((x: any) => (login.includes('@') ? x.email?.toLowerCase() : x.username) === login);
  return Boolean(mine) && verifyPassword(password, mine.password_hash);
}

export interface AccountInput {
  /** A newly chosen picture, as a data URL. */
  photo?: string;
  name: string; roleLine: string; email: string;
  notifyApps?: boolean; notifyMessages?: boolean; notifyProfiles?: boolean; notifyWhen?: string;
  currentPassword?: string; newPassword?: string; again?: string;
}

export async function updateAccount(db: any, actor: Actor, input: AccountInput): Promise<Result<{ session?: { id: string; session_version: number } }>> {
  const person = await load(db, actor.id);
  if (!person) return fail(404, 'That account no longer exists.');
  const name = clean(input.name), roleLine = clean(input.roleLine), email = clean(input.email).toLowerCase() || null;
  const errors: FieldError[] = [];
  if (!name) errors.push(['name', 'Add your name.']);
  if (!roleLine) errors.push(['roleLine', 'Add your role at 24FPS.']);
  if (email && !MAIL.test(email)) errors.push(['email', BAD_MAIL]);
  else if (email && (await taken(db, 'email', email, actor.id))) errors.push(['email', 'That email is already in use.']);

  // The current password alone may just be the browser filling it in.
  const changing = Boolean(input.newPassword || input.again);
  if (changing) {
    if (!input.currentPassword || !(await verifyPassword(input.currentPassword, person.password_hash))) errors.push(['currentPassword', 'Enter your current password.']);
    else if ((input.newPassword ?? '').trim().length < 8) errors.push(['newPassword', SHORT]);
    else if (input.newPassword !== input.again) errors.push(['again', 'The two passwords do not match.']);
  }
  if (errors.length) return invalid(errors);

  const chosen = await upload(db, input.photo);
  if (chosen.error) return fail(400, chosen.error);
  const patch: Record<string, unknown> = { name, role_line: roleLine, email, ...(chosen.url ? { photo_url: chosen.url } : {}) };
  if (input.notifyApps !== undefined) patch.notify_apps = input.notifyApps;
  if (input.notifyMessages !== undefined) patch.notify_messages = input.notifyMessages;
  if (input.notifyProfiles !== undefined) patch.notify_profiles = input.notifyProfiles;
  if (input.notifyWhen !== undefined) patch.notify_when = input.notifyWhen === 'daily' ? 'daily' : 'now';
  const changes = diff(person, patch, { notify_apps: true, notify_messages: true, notify_profiles: true, notify_when: 'now' });

  const session_version = person.session_version + 1;
  const password = changing ? { password_hash: await hashPassword(input.newPassword!), session_version } : {};
  if (changes.length || changing) await must(db.from('admin_users').update({ ...patch, ...password }).eq('id', actor.id));
  if (changing) await passwordChanged(db, 'admin', actor.id, password.password_hash as string);
  if (changing || changes.some((c) => c.field === 'email')) await voidTokens(db, actor.id);
  await record(db, entry(actor, person, 'changed their account', changes.filter((c) => c.field !== 'email')));
  const mail = changes.filter((c) => c.field === 'email');
  if (mail.length) await record(db, entry(actor, person, 'changed their email', mail, 'Email changes cannot be undone.'));
  if (changing) await record(db, entry(actor, person, 'changed their password', [], 'A password change cannot be undone.'));
  return { ok: true, session: changing ? { id: actor.id, session_version } : undefined };
}

// Undo restores the old values, under the same protection as editing them.
registerUndo(
  'person',
  async (db, id, changes) => {
    await must(db.from('admin_users').update(Object.fromEntries(changes.map((c) => [c.field, c.before]))).eq('id', id));
  },
  async (db, id, actorId) => {
    const [person, actor] = await Promise.all([load(db, id), load(db, actorId)]);
    return Boolean(person && actor && canManage(actor, person));
  },
);
