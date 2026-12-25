import { afterEach, describe, expect, it, vi } from 'vitest';
import { addPerson, removePerson, resetPerson, updateAccount, updatePerson, validatePerson, wasRemoved } from '../../src/lib/admin/people';
import { undo } from '../../src/lib/admin/history';
import { hashPassword } from '../../src/lib/auth';
import { fakeDb } from './fakes';

const main = { id: 'm', role: 'main_admin' as const };
const admin = { id: 'a', role: 'admin' as const };
const editor = { id: 'e', role: 'editor' as const };
const env = { BREVO_API_KEY: 'k', ADMIN_BASE_URL: 'https://x.test' };
const row = (id: string, role: string, extra = {}) => ({ id, username: `u-${id}`, name: id.toUpperCase(), role, session_version: 1, email: null, ...extra });
const seed = () => fakeDb({ admin_users: [row('m', 'main_admin'), row('a', 'admin'), row('e', 'editor')] });
const find = (db: any, id: string) => db.tables.admin_users.find((u: any) => u.id === id);
const fresh = { name: 'Ama Owusu', username: 'ama', role: 'editor', firstPassword: 'longenough' };
const send = (status: number) => vi.stubGlobal('fetch', async () => new Response('{}', { status }));

afterEach(() => vi.unstubAllGlobals());

describe('people and access', () => {
  it('asks for a name, a username and a sound email', () => {
    expect(validatePerson({ name: '', username: '', role: 'editor' })[0][1]).toBe('Add a full name and a username.');
    expect(validatePerson({ ...fresh, email: 'nope' })[0][1]).toBe('This email address does not look right.');
  });
  it('tells a removed person plainly, only if they know the old password', async () => {
    const db = seed();
    find(db, 'e').password_hash = await hashPassword('their-old-pass');
    await removePerson(db, admin, 'e');
    expect(await wasRemoved(db, 'u-e', 'their-old-pass')).toBe(true);
    expect(await wasRemoved(db, 'u-e', 'a-guess')).toBe(false);
    expect(await wasRemoved(db, 'nobody', 'their-old-pass')).toBe(false);
  });
  it('is closed to editors', async () => {
    const db = seed();
    for (const call of [addPerson(db, env, editor, fresh), updatePerson(db, editor, 'a', { name: 'X' }), resetPerson(db, env, editor, 'a', 'longenough'), removePerson(db, editor, 'a')]) {
      expect(await call).toMatchObject({ ok: false, status: 403 });
    }
  });
  it('protects the main admin from other admins', async () => {
    const db = seed();
    for (const call of [updatePerson(db, admin, 'm', { role: 'editor' }), resetPerson(db, env, admin, 'm', 'longenough'), removePerson(db, admin, 'm')]) {
      expect(await call).toMatchObject({ ok: false, status: 403 });
    }
    expect(find(db, 'm').role).toBe('main_admin');
  });
  it('never makes a second main admin, and nobody removes themselves', async () => {
    const db = seed();
    expect(await addPerson(db, env, main, { ...fresh, role: 'main_admin' })).toMatchObject({ ok: false });
    expect(await updatePerson(db, main, 'a', { role: 'main_admin' })).toMatchObject({ ok: false });
    expect(await removePerson(db, admin, 'a')).toMatchObject({ ok: false });
    expect(await updatePerson(db, admin, 'a', { role: 'editor' })).toMatchObject({ ok: false });
  });
  it('lets an admin change a username, unless it is taken or unusable', async () => {
    const db = seed();
    expect(await updatePerson(db, main, 'e', { username: 'Kofi' })).toMatchObject({ ok: true });
    expect(find(db, 'e').username).toBe('kofi');
    expect(await updatePerson(db, main, 'e', { username: 'u-a' })).toMatchObject({ ok: false, status: 409 });
    expect(await updatePerson(db, main, 'e', { username: 'no spaces' })).toMatchObject({ ok: false, status: 400 });
  });
  it('makes someone without an email choose their own password', async () => {
    const db = seed();
    expect(await addPerson(db, env, main, fresh)).toMatchObject({ ok: true });
    expect(db.tables.admin_users.at(-1)).toMatchObject({ username: 'ama', must_change_password: true });
  });
  it('refuses a taken username or email, whatever the letter case', async () => {
    const db = seed();
    find(db, 'a').email = 'ama@x.co';
    expect(await addPerson(db, env, main, { ...fresh, username: 'U-A' })).toMatchObject({ ok: false, status: 409 });
    expect(await addPerson(db, env, main, { ...fresh, email: 'AMA@x.co' })).toMatchObject({ ok: false, status: 409 });
  });
  it('keeps the person when the invite cannot be sent', async () => {
    send(500);
    const db = seed();
    expect(await addPerson(db, env, main, { ...fresh, email: 'ama@x.co' })).toMatchObject({ ok: true, emailSent: false });
    expect(db.tables.admin_users).toHaveLength(4);
  });
  it('signs people out when reset, and removes them for good', async () => {
    const db = seed();
    await resetPerson(db, env, main, 'e', 'brandnewpass');
    expect(find(db, 'e')).toMatchObject({ session_version: 2, must_change_password: true });
    expect(await removePerson(db, main, 'e')).toMatchObject({ ok: true });
    expect(find(db, 'e')).toBeUndefined();
    expect(db.tables.history.at(-1)).toMatchObject({ user_name: 'M', undoable: false });
  });
  it('does not let undo go round the protection of the main admin', async () => {
    const db = seed();
    await updatePerson(db, main, 'm', { name: 'Eugene' });
    const { id } = db.tables.history[0];
    expect(await undo(db, id, 'a')).toEqual({ ok: false, reason: 'not_undoable' });
    expect(await undo(db, id, 'm')).toEqual({ ok: true });
    expect(find(db, 'm').name).toBe('M');
  });
});

describe('your account', () => {
  const form = { name: 'A', roleLine: 'Lead', email: '' };
  it('asks for a name and a role', async () => {
    expect(await updateAccount(seed(), admin, { name: '', roleLine: '', email: '' })).toMatchObject({
      ok: false, fields: [['name', 'Add your name.'], ['roleLine', 'Add your role at 24fps.']],
    });
  });
  it('blocks a password change without the current password', async () => {
    const db = seed();
    find(db, 'a').password_hash = await hashPassword('oldpassword');
    const change = { ...form, newPassword: 'newpassword', again: 'newpassword' };
    expect(await updateAccount(db, admin, { ...change, currentPassword: 'wrong' })).toMatchObject({ ok: false, fields: [['currentPassword', 'Enter your current password.']] });
    expect(await updateAccount(db, admin, { ...change, currentPassword: 'oldpassword' })).toMatchObject({ ok: true, session: { id: 'a', session_version: 2 } });
  });
});
