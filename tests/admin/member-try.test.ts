import { describe, expect, it } from 'vitest';
import { fakeDb } from './fakes';
import { memberTried } from '../../src/lib/admin/member-try';

const who = { name: 'Ama Owusu', email: 'ama@example.test' };
const at = (t: string) => new Date(`2027-01-04T${t}:00Z`);

describe('a member trying the admin', () => {
  it('logs each try and tells the admins once, on the third in a day', async () => {
    const db = fakeDb({ admin_users: [{ id: '1', email: 'boss@example.test', role: 'main_admin' }, { id: '2', email: 'ed@example.test', role: 'editor' }] });
    const sent: string[] = [];
    const send = async (to: string) => { sent.push(to); };
    await memberTried(db, who, send, at('09:00'));
    await memberTried(db, who, send, at('09:05'));
    expect(sent).toEqual([]);
    await memberTried(db, who, send, at('09:10'));
    await memberTried(db, who, send, at('09:15'));
    expect(sent).toEqual(['boss@example.test']);
  });
  it('forgets tries older than a day', async () => {
    const db = fakeDb({ admin_users: [{ id: '1', email: 'boss@example.test', role: 'admin' }] });
    const sent: string[] = [];
    const send = async (to: string) => { sent.push(to); };
    await memberTried(db, who, send, new Date('2027-01-01T09:00:00Z'));
    await memberTried(db, who, send, new Date('2027-01-01T09:01:00Z'));
    await memberTried(db, who, send, at('09:00'));
    expect(sent).toEqual([]);
  });
});
