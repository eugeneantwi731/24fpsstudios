import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { invite, listAccounts } from '../../src/lib/crew/accounts';
import { profileOwner, sendProfile, takeBack } from '../../src/lib/crew/profile';

const input = { name: 'Abena Kusi', nickname: '', category: 'faculty', program: 'Design', role: 'Animator', expertise: ['2D'], bio: 'I draw and animate short films with the lab every single week.', email: 'abena@example.com', portfolio: '', socials: [] };
const setupAccount = async (members: any[] = []) => {
  const db = fakeDb({ members });
  const sent = await invite(db, { email: 'abena@example.com', first: 'Abena', last: 'Kusi', cat: 'student' });
  return { db, id: sent.ok ? sent.account.id : '' };
};

describe('a member profile', () => {
  it('waits for approval and keeps their status', async () => {
    const { db, id } = await setupAccount();
    expect((await sendProfile(db, id, input, '2029-07')).ok).toBe(true);
    await sendProfile(db, id, { ...input, role: 'Director' }, '2029-07');
    expect(db.tables.member_submissions).toHaveLength(1);
    expect(db.tables.member_submissions[0]).toMatchObject({ status: 'pending', role: 'Director', category: 'student' });
  });

  it('is tied to the profile already on the Team page, and can be taken back', async () => {
    const { db, id } = await setupAccount([{ id: 'm1', email: 'abena@example.com', name: 'Abena Kusi', category: 'alumni' }]);
    await sendProfile(db, id, input, '');
    const waiting = db.tables.member_submissions[0];
    expect(await profileOwner(db, listAccounts, waiting.id)).toBe('m1');
    await takeBack(db, id);
    expect(db.tables.member_submissions).toHaveLength(0);
  });
});
