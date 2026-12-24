import { describe, expect, it } from 'vitest';
import { testEmail } from '../../src/lib/admin/test-email';
import { fakeDb } from './fakes';

const db = (email: string | null) => fakeDb({ admin_users: [{ id: 'me', email }] });
const ok = async () => ({ ok: true as const });

describe('the test email in Settings', () => {
  it('goes to your own saved address', async () => {
    const sent: any[] = [];
    const result = await testEmail(db('ama@x.test'), 'me', async (m) => { sent.push(m); return { ok: true }; });
    expect(result).toEqual({ ok: true, message: 'Sent to ama@x.test. Check your inbox and spam folder.' });
    expect(sent[0].to).toBe('ama@x.test');
  });
  it('says when no address is saved', async () => {
    expect(await testEmail(db(null), 'me', ok)).toEqual({ ok: false, message: 'No email is saved on your account. Add it, press Save changes, then try again.' });
  });
  it('passes on why it failed', async () => {
    const fail = async () => ({ ok: false as const, error: 'Could not send through Gmail: 535 not accepted' });
    expect(await testEmail(db('ama@x.test'), 'me', fail)).toEqual({ ok: false, message: 'Could not send through Gmail: 535 not accepted' });
  });
});
