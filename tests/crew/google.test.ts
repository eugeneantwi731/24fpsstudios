import { describe, expect, it } from 'vitest';
import { authorizeUrl, claims, connectGoogle, disconnectGoogle, enterWithGoogle, googleReady } from '../../src/lib/crew/google';
import { getAccount, invite, chooseFirstUsername, updateAccount } from '../../src/lib/crew/accounts';
import { fakeDb } from '../admin/fakes';

const env = { GOOGLE_CLIENT_ID: 'client', GOOGLE_CLIENT_SECRET: 'shh' };
const now = new Date('2026-12-27T10:00:00Z');
const token = (patch: Record<string, unknown> = {}) => `x.${Buffer.from(JSON.stringify({
  iss: 'https://accounts.google.com', aud: 'client', exp: now.getTime() / 1000 + 600, nonce: 'n1', email: 'Ama@Example.test', email_verified: true, ...patch,
})).toString('base64url')}.y`;

async function seed() {
  const db = fakeDb({ admin_store: [] });
  const made = await invite(db, { email: 'ama@example.test', first: 'Ama', last: 'Owusu', cat: 'student' }, now);
  if (!made.ok) throw new Error(made.error);
  return { db, id: made.account.id };
}

describe('Google sign-in', () => {
  it('is offered only once both keys are set', () => {
    expect(googleReady({})).toBe(false);
    expect(googleReady(env)).toBe(true);
  });
  it('asks Google for the email and sends the state back', () => {
    const url = new URL(authorizeUrl(env, 'https://crew.test/api/crew/google', 's1', 'n1'));
    expect(url.host).toBe('accounts.google.com');
    expect(url.searchParams.get('state')).toBe('s1');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
  });
  it('accepts only a verified, current answer meant for us', () => {
    expect(claims(env, token(), 'n1', now)).toBe('ama@example.test');
    for (const bad of [{ aud: 'other' }, { iss: 'https://evil.test' }, { exp: 1 }, { nonce: 'n2' }, { email_verified: false }])
      expect(claims(env, token(bad), 'n1', now)).toBeNull();
    expect(claims(env, 'nonsense', 'n1', now)).toBeNull();
  });
  it('turns away an email nobody was accepted with', async () => {
    const { db } = await seed();
    expect(await enterWithGoogle(db, 'who@example.test', {}, now)).toEqual({ ok: false, reason: 'none' });
  });
  it('lets an accepted member join with it, using the username they chose', async () => {
    const { db, id } = await seed();
    const res = await enterWithGoogle(db, 'ama@example.test', { username: 'ama.draws' }, now);
    expect(res).toMatchObject({ ok: true, first: true });
    expect(await getAccount(db, id)).toMatchObject({ google: true, username: 'ama.draws', invite: null, passwordHash: null, joinedAt: now.toISOString() });
  });
  it('turns away someone whose access is off', async () => {
    const { db, id } = await seed();
    const row = db.tables.admin_store.find((r: any) => r.key === `crew:${id}`)!;
    row.data.off = true;
    expect(await enterWithGoogle(db, 'ama@example.test', {}, now)).toEqual({ ok: false, reason: 'removed' });
  });
  it('connects only the same email, and keeps one way in', async () => {
    const { db, id } = await seed();
    await enterWithGoogle(db, 'ama@example.test', {}, now);
    expect(await disconnectGoogle(db, id)).toMatchObject({ ok: false });
    expect(await connectGoogle(db, id, 'other@example.test')).toBe(false);
    expect(await connectGoogle(db, id, 'ama@example.test')).toBe(true);
    db.tables.admin_store.find((r: any) => r.key === `crew:${id}`)!.data.passwordHash = 'set';
    expect(await disconnectGoogle(db, id)).toMatchObject({ ok: true });
    expect((await getAccount(db, id))!.google).toBe(false);
  });
});

describe('the username after a first Google sign-in', () => {
  it('is asked for once, and picking it does not start the 30-day wait', async () => {
    const db = fakeDb();
    const sent = await invite(db, { email: 'yaa@example.test', first: 'Yaa', last: 'Asa', cat: 'student' });
    const id = sent.ok ? sent.account.id : '';
    await enterWithGoogle(db, 'yaa@example.test', {});
    expect((await getAccount(db, id))?.pickName).toBe(true);
    expect((await chooseFirstUsername(db, id, '@Yaa.Draws')).ok).toBe(true);
    expect(await getAccount(db, id)).toMatchObject({ username: 'yaa.draws', pickName: false, renamedAt: null });
    expect((await chooseFirstUsername(db, id, 'again')).ok).toBe(false);
  });
});

describe('disconnecting Google', () => {
  it('stops Continue with Google until it is connected again', async () => {
    const db = fakeDb();
    const sent = await invite(db, { email: 'efua@example.test', first: 'Efua', last: 'Mensa', cat: 'student' });
    const id = sent.ok ? sent.account.id : '';
    await enterWithGoogle(db, 'efua@example.test', {});
    await updateAccount(db, id, { passwordHash: 'set' });
    expect((await disconnectGoogle(db, id)).ok).toBe(true);
    expect(await enterWithGoogle(db, 'efua@example.test', {})).toEqual({ ok: false, reason: 'off' });
    expect(await connectGoogle(db, id, 'efua@example.test')).toBe(true);
    expect((await enterWithGoogle(db, 'efua@example.test', {})).ok).toBe(true);
  });
});
