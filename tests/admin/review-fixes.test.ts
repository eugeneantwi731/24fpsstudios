import { afterEach, describe, expect, it, vi } from 'vitest';
import { issueToken, peekToken, useToken } from '../../src/lib/admin/tokens';
import { setPassword } from '../../src/lib/admin/password';
import { addPerson, resetPerson, updateAccount, updatePerson } from '../../src/lib/admin/people';
import { createSession, resolveSession } from '../../src/lib/admin/sessions';
import { routeFor } from '../../src/lib/admin/routing';
import { accountEmail } from '../../src/lib/admin/email';
import { postForm } from '../../src/scripts/admin/request';
import { fakeDb, fakeKv } from './fakes';

const env = { BREVO_API_KEY: 'k', ADMIN_BASE_URL: 'https://x.test' };
const main = { id: 'm', role: 'main_admin' as const };
const row = (id: string, role: string, extra = {}) => ({ id, username: `u-${id}`, name: id.toUpperCase(), role, session_version: 1, email: null, ...extra });
const seed = (extra = {}) => fakeDb({ admin_users: [row('m', 'main_admin'), row('e', 'editor', extra)] });
const sends = () => vi.stubGlobal('fetch', async () => new Response('{}', { status: 201 }));
const broken = () => {
  const q: any = new Proxy({}, { get: (_, p) => p === 'then' ? (ok: any) => ok({ data: null, error: { message: 'down' } }) : p === 'maybeSingle' || p === 'single' ? async () => ({ data: null, error: { message: 'down' } }) : () => q });
  return { from: () => q };
};

afterEach(() => vi.unstubAllGlobals());

describe('old links die when they should', () => {
  it('after a password is set', async () => {
    const db = seed();
    const invite = await issueToken(db, 'e', 'invite');
    await setPassword(db, 'e', 'longenough');
    expect(await peekToken(db, invite, 'invite')).toBeNull();
  });
  it('after the email is changed', async () => {
    const db = seed({ email: 'typo@x.co' });
    const invite = await issueToken(db, 'e', 'invite');
    await updatePerson(db, main, 'e', { email: 'right@x.co' });
    expect(await peekToken(db, invite, 'invite')).toBeNull();
  });
  it('after you change your own email', async () => {
    const db = seed({ email: 'old@x.co' });
    const reset = await issueToken(db, 'e', 'reset');
    await updateAccount(db, { id: 'e', role: 'editor' }, { name: 'E', roleLine: 'R', email: 'new@x.co' });
    expect(await peekToken(db, reset, 'reset')).toBeNull();
  });
  it('after an admin reset, except the link just sent', async () => {
    sends();
    const db = seed({ email: 'e@x.co' });
    const invite = await issueToken(db, 'e', 'invite');
    await resetPerson(db, env, main, 'e');
    expect(await peekToken(db, invite, 'invite')).toBeNull();
    expect(db.tables.account_tokens.filter((t: any) => t.used_at === null).map((t: any) => t.kind)).toEqual(['reset']);
  });
});

describe('review findings', () => {
  it('does not redirect off the site', () => {
    expect(routeFor('admin.24fpsstudios.com', '/admin//evil.com/x')).toEqual({ kind: 'redirect', to: '/evil.com/x' });
  });
  it('reports a database outage instead of signing people out', async () => {
    const kv = fakeKv();
    const token = await createSession(kv, { id: 'e', session_version: 1 }, false);
    await expect(resolveSession(broken(), kv, token)).rejects.toThrow('down');
    await expect(peekToken(broken(), 'x', 'reset')).rejects.toThrow('down');
    await expect(useToken(broken(), 'x', 'reset')).rejects.toThrow('down');
  });
  it('sends no dead link when the admin address is not configured', async () => {
    sends();
    const db = seed({ email: 'e@x.co', password_hash: 'keep' });
    expect(await resetPerson(db, { BREVO_API_KEY: 'k' }, main, 'e')).toMatchObject({ ok: false, status: 502 });
    expect(db.tables.admin_users[1].password_hash).toBe('keep');
    expect(await addPerson(db, { BREVO_API_KEY: 'k' }, main, { name: 'A B', username: 'ab', email: 'a@x.co', role: 'editor' })).toMatchObject({ ok: true, emailSent: false });
  });
  it('counts setting a password as signing in', async () => {
    const db = seed();
    await setPassword(db, 'e', 'longenough');
    expect(db.tables.admin_users[1].last_sign_in).toBeTruthy();
  });
  it('saves your name even if the browser filled in the current password', async () => {
    const db = seed({ password_hash: 'x:y' });
    expect(await updateAccount(db, { id: 'e', role: 'editor' }, { name: 'New', roleLine: 'R', email: '', currentPassword: 'autofilled' })).toMatchObject({ ok: true });
  });
  it('does not promise the old password still works after an admin reset', () => {
    const person = { first: 'A', user: 'a', role: 'editor' as const, by: 'M', link: 'https://x.test', sender: { name: 'M', roleLine: 'R' } };
    expect(accountEmail('reset', person).html).toContain('your password stays the same');
    const { html } = accountEmail('reset', { ...person, byAdmin: true });
    expect(html).not.toContain('your password stays the same');
    expect(html).toContain('M reset the password');
  });
  it('always gives the screen something to say', async () => {
    vi.stubGlobal('fetch', async () => new Response('<h1>Error</h1>', { status: 500 }));
    expect((await postForm('/x', new FormData())).data.error).toBe('Something went wrong. Please try again.');
    vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
    expect((await postForm('/x', new FormData())).data.error).toContain('Could not reach the server');
  });
});
