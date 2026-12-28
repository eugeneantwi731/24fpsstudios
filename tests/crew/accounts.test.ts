import { describe, expect, it } from 'vitest';
import { fakeDb, fakeKv } from '../admin/fakes';
import { acceptInvite, changeUsername, invite, openInvite, requestReset, resolveCrew, setAccess, signIn, startSession, useReset } from '../../src/lib/crew/accounts';

const abena = { email: 'Abena@Example.com', first: 'Abena', last: 'Kusi', cat: 'student', program: 'Design', grad: '2029-07' };
const joined = async () => {
  const db = fakeDb(), kv = fakeKv();
  const sent = await invite(db, abena);
  if (!sent.ok) throw new Error(sent.error);
  const done = await acceptInvite(db, sent.token, { username: 'abenakusi', password: 'a long password' });
  if (!done.ok) throw new Error(done.error);
  return { db, kv, sent, account: done.account };
};

describe('crew accounts', () => {
  it('invites by email with a suggested username and a week to accept', async () => {
    const db = fakeDb();
    const sent = await invite(db, abena);
    expect(sent.ok && sent.account.email).toBe('abena@example.com');
    const open = sent.ok && await openInvite(db, sent.token);
    expect(open && open.username).toBe('abenakusi');
    expect(await openInvite(db, sent.ok ? sent.token : '', new Date(Date.now() + 8 * 86_400_000))).toBeNull();
  });

  it('a new invite replaces the old one and keeps one account', async () => {
    const db = fakeDb();
    const first = await invite(db, abena);
    await invite(db, abena);
    expect(db.tables.admin_store).toHaveLength(1);
    expect(await openInvite(db, first.ok ? first.token : '')).toBeNull();
  });

  it('accepting works once and allows signing in', async () => {
    const { db, sent } = await joined();
    expect((await acceptInvite(db, sent.token, { username: 'other', password: 'a long password' })).ok).toBe(false);
    expect((await signIn(db, fakeKv(), 'abena@example.com', 'a long password')).ok).toBe(true);
    expect((await invite(db, abena)).ok).toBe(false);
  });

  it('refuses a short password, a reserved name and a taken name', async () => {
    const { db } = await joined();
    const kofi = await invite(db, { ...abena, email: 'k@example.com' });
    const token = kofi.ok ? kofi.token : '';
    for (const [username, password] of [['kofi', 'short'], ['admin', 'a long password'], ['abenakusi', 'a long password']]) {
      expect((await acceptInvite(db, token, { username, password })).ok).toBe(false);
    }
  });

  it('makes someone wait after five wrong passwords', async () => {
    const { db } = await joined();
    const kv = fakeKv();
    for (let n = 0; n < 5; n++) await signIn(db, kv, 'abena@example.com', 'wrong password');
    const res = await signIn(db, kv, 'abena@example.com', 'a long password');
    expect(!res.ok && res.reason).toBe('wait');
  });

  it('turning access off ends sessions and says so at sign-in', async () => {
    const { db, kv, account } = await joined();
    const token = await startSession(kv, account, false);
    expect((await resolveCrew(db, kv, token))?.email).toBe('abena@example.com');
    await setAccess(db, account.id, false);
    expect(await resolveCrew(db, kv, token)).toBeNull();
    const res = await signIn(db, kv, 'abena@example.com', 'a long password');
    expect(!res.ok && res.reason).toBe('removed');
  });

  it('a reset link changes the password once and signs out elsewhere', async () => {
    const { db, kv, account } = await joined();
    const token = await startSession(kv, account, false);
    const reset = await requestReset(db, 'abena@example.com');
    expect((await useReset(db, reset!.token, 'another long one')).ok).toBe(true);
    expect((await useReset(db, reset!.token, 'yet another one')).ok).toBe(false);
    expect(await resolveCrew(db, kv, token)).toBeNull();
    expect(await requestReset(db, 'nobody@example.com')).toBeNull();
  });

  it('allows one username change in 30 days', async () => {
    const { db, account } = await joined();
    expect((await changeUsername(db, account.id, 'abena.k')).ok).toBe(true);
    expect((await changeUsername(db, account.id, 'abena.kk')).ok).toBe(false);
  });
});

describe('a corrected email', () => {
  const member = { ...abena, memberId: 'm1' };

  it('stops the link sent to the old address', async () => {
    const db = fakeDb({ members: [{ id: 'm1', email: 'abena@example.com' }] });
    const first = await invite(db, member);
    const token = first.ok ? first.token : '';
    expect(await openInvite(db, token)).not.toBeNull();
    db.tables.members[0].email = 'right@example.com';
    expect(await openInvite(db, token)).toBeNull();
  });

  it('leaves one invite behind when sent again', async () => {
    const db = fakeDb({ members: [{ id: 'm1', email: 'right@example.com' }] });
    await invite(db, member);
    const again = await invite(db, { ...member, email: 'right@example.com' });
    expect(db.tables.admin_store).toHaveLength(1);
    expect(again.ok && (await openInvite(db, again.token))?.email).toBe('right@example.com');
  });
});

describe('signing in with a username', () => {
  it('takes the username as well as the email, and counts wrong tries for both together', async () => {
    const { db } = await joined();
    expect((await signIn(db, fakeKv(), 'AbenaKusi', 'a long password')).ok).toBe(true);
    expect((await signIn(db, fakeKv(), '@abenakusi', 'a long password')).ok).toBe(true);
    expect((await requestReset(db, 'abenakusi'))?.account.email).toBe('abena@example.com');
    const kv = fakeKv();
    for (let n = 0; n < 5; n++) await signIn(db, kv, n % 2 ? 'abenakusi' : 'abena@example.com', 'wrong password');
    const res = await signIn(db, kv, 'abenakusi', 'a long password');
    expect(!res.ok && res.reason).toBe('wait');
  });
});
