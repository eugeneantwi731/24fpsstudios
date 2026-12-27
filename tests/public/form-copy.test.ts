import { describe, expect, it } from 'vitest';
import { answers, claimCopy } from '../../src/lib/public/form-copy';
import { build } from '../../src/lib/crew/mail';
import { fakeDb } from '../admin/fakes';

const row = { id: 's1', email: 'abena@example.test', name: 'Abena Kusi', nickname: null, category: 'student', program: 'Design', role: 'Animator', expertise: ['2D', '3D'], bio: 'I draw <b>boards</b>.', portfolio: '', socials: { instagram: 'https://instagram.com/abena' } };

describe('the copy of a member form', () => {
  it('goes once for each form, and once a day to an address', async () => {
    const db = fakeDb(), now = new Date('2027-01-01T10:00:00Z');
    expect(await claimCopy(db, row, now)).toBe(true);
    expect(await claimCopy(db, row, now)).toBe(false);
    expect(await claimCopy(db, { ...row, id: 's2' }, now)).toBe(false);
    expect(await claimCopy(db, { ...row, id: 's2' }, new Date('2027-01-02T11:00:00Z'))).toBe(true);
  });

  it('lists what they sent, with nothing they typed treated as page code', () => {
    const made = build('form-copy', { first: 'Abena', ...answers(row, '2027-07') });
    for (const text of ['Abena Kusi', 'Student', 'Design', 'Animator', '2D, 3D', 'July 2027', 'abena@example.test', 'instagram.com/abena', '&lt;b&gt;boards&lt;/b&gt;']) expect(made.html).toContain(text);
    expect(made.html).not.toContain('<b>boards</b>');
    expect(made.html).not.toContain('NICKNAME');
  });
});
