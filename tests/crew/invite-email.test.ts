import { describe, expect, it, vi } from 'vitest';
import { fakeDb } from '../admin/fakes';

const sent = vi.fn();
vi.mock('../../src/lib/crew/email', () => ({ crewEmail: (...a: unknown[]) => sent(...a) }));
const { share, crewStatus } = await import('../../src/lib/crew/staff');
const { listAccounts } = await import('../../src/lib/crew/accounts');

const person = { email: 'ama@example.test', first: 'Ama', last: 'Sample', cat: 'student', memberId: 'm1' };
const send = { secret: 'a'.repeat(40), via: 'email', link: 'https://crew.example.test/welcome?invite=x' };
const status = async (db: any) => crewStatus(await listAccounts(db), { uid: 'm1', email: person.email });

describe('emailing a Crew invite', () => {
  it('shows as not invited when the email does not go out', async () => {
    const db = fakeDb();
    sent.mockResolvedValueOnce({ ok: false, error: 'x' });
    expect(await share(db, {}, 'invite', person, send)).toEqual({ ok: false, error: 'The email could not be sent. Please try again in a minute.' });
    expect(await status(db)).toBeNull();
  });
  it('shows as sent once the email has gone', async () => {
    const db = fakeDb();
    sent.mockResolvedValueOnce({ ok: true });
    expect(await share(db, {}, 'invite', person, send)).toEqual({ ok: true });
    expect(await status(db)).toMatchObject({ st: 'sent', via: 'email' });
  });
});
