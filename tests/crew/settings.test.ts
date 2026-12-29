import { describe, expect, it } from 'vitest';
import { fakeDb, fakeKv } from '../admin/fakes';
import { acceptInvite, getAccount, invite, resolveCrew, signIn, startSession } from '../../src/lib/crew/accounts';
import { listDevices, seenDevice, signOutDevice, signOutOthers } from '../../src/lib/crew/devices';
import { askDelete, changePassword, removeAccount, savePrefs, wants } from '../../src/lib/crew/settings';

const WIN = 'Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537';
const PHONE = 'Mozilla/5.0 (iPhone) Version/17 Safari/604';

async function joined() {
  const db = fakeDb(), kv = fakeKv();
  const sent = await invite(db, { email: 'a@x.test', first: 'Ama', last: 'Kusi', cat: 'student' });
  if (!sent.ok) throw new Error(sent.error);
  const done = await acceptInvite(db, sent.token, { username: 'amakusi', password: 'a long password' });
  if (!done.ok) throw new Error(done.error);
  return { db, kv, account: done.account };
}

describe('devices', () => {
  it('lists this device first and signs another one out for good', async () => {
    const db = fakeDb();
    await seenDevice(db, 'me', 'one', WIN, 'Accra, Ghana');
    await seenDevice(db, 'me', 'two', PHONE, 'Kumasi, Ghana');
    const list = await listDevices(db, 'me', 'one');
    expect(list.map((d) => [d.dev, d.near, d.me, d.phone])).toEqual([
      ['Chrome on Windows', 'Accra, Ghana', true, false],
      ['Safari on iPhone', 'Kumasi, Ghana', false, true],
    ]);
    await signOutDevice(db, 'me', list[1].id);
    expect(await seenDevice(db, 'me', 'two', PHONE, '')).toBe(false);
    expect(await listDevices(db, 'me', 'one')).toHaveLength(1);
  });

  it('signs out everywhere else and keeps this one', async () => {
    const db = fakeDb();
    for (const sid of ['one', 'two', 'three']) await seenDevice(db, 'me', sid, WIN, '');
    await signOutOthers(db, 'me', 'two');
    expect(await seenDevice(db, 'me', 'two', WIN, '')).toBe(true);
    expect(await seenDevice(db, 'me', 'one', WIN, '')).toBe(false);
    expect(await seenDevice(db, 'me', 'three', WIN, '')).toBe(false);
  });
});

describe('settings', () => {
  it('keeps only known choices and only the needed emails by default', async () => {
    const { db, account } = await joined();
    expect(wants(account, 'challenges')).toBe(false);
    expect(wants(account, 'dues')).toBe(true);
    await savePrefs(db, account.id, { emails: { challenges: false, nonsense: false }, often: 'daily', receipts: false });
    const saved = (await getAccount(db, account.id))!;
    expect(wants(saved, 'challenges')).toBe(false);
    expect(saved.prefs).toEqual({ emails: { challenges: false }, often: 'daily', receipts: false });
  });

  it('changing the password needs the old one and ends other sessions', async () => {
    const { db, kv, account } = await joined();
    const token = await startSession(kv, account, false);
    expect((await changePassword(db, account.id, 'wrong one', 'another long one')).ok).toBe(false);
    expect((await changePassword(db, account.id, 'a long password', 'short')).ok).toBe(false);
    expect((await changePassword(db, account.id, 'a long password', 'another long one')).ok).toBe(true);
    expect(await resolveCrew(db, kv, token)).toBeNull();
    expect((await signIn(db, kv, 'a@x.test', 'another long one')).ok).toBe(true);
  });

  it('a deletion can be asked for, taken back, and carried out', async () => {
    const { db, account } = await joined();
    db.tables.members = [{ id: 'm1', name: 'Ama Kusi', email: 'a@x.test', deleted_at: null, published: true }];
    db.tables.admin_store.push({ key: 'class:5', version: 1, data: { id: 5, subs: [{ m: account.id }, { m: 'other' }], disc: [{ id: 1, m: account.id, text: 'hi', replies: [] }], pick: [], exc: {}, ext: {}, seen: {} } });
    db.tables.admin_store.push({ key: 'announcements', version: 1, data: [{ id: 1, com: [{ m: account.id }, { m: 'other' }], seen: [account.id] }] });
    await askDelete(db, account.id, true);
    expect((await getAccount(db, account.id))!.deleteAsked).toBeTruthy();
    await askDelete(db, account.id, false);
    expect((await getAccount(db, account.id))!.deleteAsked).toBeNull();

    await removeAccount(db, account.id, 'm1');
    expect(await getAccount(db, account.id)).toBeNull();
    const c = db.tables.admin_store.find((r: any) => r.key === 'class:5')!.data;
    expect(c.subs).toEqual([{ m: 'other' }]);
    expect(c.disc[0]).toMatchObject({ gone: true, text: '' });
    expect(db.tables.admin_store.find((r: any) => r.key === 'announcements')!.data[0].com).toEqual([{ m: 'other' }]);
    expect(db.tables.members[0]).toMatchObject({ published: false, was_published: true });
    expect(db.tables.members[0].deleted_at).toBeTruthy();
  });
});
