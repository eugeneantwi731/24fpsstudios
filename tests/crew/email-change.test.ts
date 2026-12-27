import { describe, expect, it } from 'vitest';
import { acceptInvite, invite, signIn, usernameIdeas } from '../../src/lib/crew/accounts';
import { changePassword } from '../../src/lib/crew/settings';
import { confirmEmailChange, openEmailChange, requestEmailChange } from '../../src/lib/crew/email-change';
import { fakeDb, fakeKv } from '../admin/fakes';

const pass = 'a long password';
const joined = async (extra: Record<string, any[]> = {}) => {
  const db = fakeDb({ members: [{ id: 'm1', email: 'old@example.test' }], admin_users: [], ...extra });
  const sent = await invite(db, { email: 'old@example.test', first: 'Abena', last: 'Kusi', cat: 'student', memberId: 'm1' });
  if (!sent.ok) throw new Error(sent.error);
  const done = await acceptInvite(db, sent.token, { username: 'abenakusi', password: pass });
  if (!done.ok) throw new Error(done.error);
  return { db, id: done.account.id };
};

describe('changing the sign-in email', () => {
  it('moves only after the link sent to the new address is used', async () => {
    const { db, id } = await joined();
    const asked = await requestEmailChange(db, id, ' New@Example.test ', pass);
    if (!asked.ok) throw new Error(asked.error);
    expect(asked.to).toBe('new@example.test');
    expect((await signIn(db, fakeKv(), 'old@example.test', pass)).ok).toBe(true);
    expect((await openEmailChange(db, asked.token))?.to).toBe('new@example.test');
    expect((await confirmEmailChange(db, asked.token)).ok).toBe(true);
    expect((await signIn(db, fakeKv(), 'new@example.test', pass)).ok).toBe(true);
    expect((await signIn(db, fakeKv(), 'old@example.test', pass)).ok).toBe(false);
    expect(db.tables.members[0].email).toBe('new@example.test');
    expect((await confirmEmailChange(db, asked.token)).ok).toBe(false);
  });

  it('needs the password, a free address, and an account with no admin side', async () => {
    const { db, id } = await joined();
    expect((await requestEmailChange(db, id, 'new@example.test', 'wrong password')).ok).toBe(false);
    expect((await requestEmailChange(db, id, 'nope', pass)).ok).toBe(false);
    await invite(db, { email: 'taken@example.test', first: 'Kofi', last: 'Mensah', cat: 'student' });
    expect((await requestEmailChange(db, id, 'taken@example.test', pass)).ok).toBe(false);
    db.tables.admin_users.push({ id: 'u1', email: 'old@example.test' });
    expect((await requestEmailChange(db, id, 'new@example.test', pass)).ok).toBe(false);
  });

  it('is called off by a new password or after a day', async () => {
    const { db, id } = await joined();
    const asked = await requestEmailChange(db, id, 'new@example.test', pass);
    const token = asked.ok ? asked.token : '';
    expect(await openEmailChange(db, token, new Date(Date.now() + 25 * 3_600_000))).toBeNull();
    await changePassword(db, id, pass, 'another long password');
    expect(await openEmailChange(db, token)).toBeNull();
  });
});

describe('username ideas', () => {
  it('offers the name and the nickname, leaving out taken ones', () => {
    expect(usernameIdeas('Abena', 'Kusi', 'Lady Bee', [])).toEqual(['abenakusi', 'ladybee', 'abena.kusi', 'abena']);
    expect(usernameIdeas('Abena', 'Kusi', '', ['abenakusi', 'abena'])).toEqual(['abena.kusi']);
  });
});
