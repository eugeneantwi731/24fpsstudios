import { afterEach, describe, expect, it, vi } from 'vitest';
import { accountEmail, sendEmail } from '../../src/lib/admin/email';

const person = {
  first: '<Ama>', user: 'ama', role: 'editor' as const, by: 'Eugene', link: 'https://x.test/invite?token=abc',
  sender: { name: 'Eugene', roleLine: 'Co-founder' },
};
const message = { to: 'a@b.co', subject: 's', html: 'h' };

afterEach(() => vi.unstubAllGlobals());

describe('account emails', () => {
  it('uses the agreed subjects', () => {
    expect(accountEmail('invite', person).subject).toBe('You have been added to the 24fps admin');
    expect(accountEmail('reset', person).subject).toBe('Reset your 24fps admin password');
  });
  it('escapes names and links the hosted logo', () => {
    const { html } = accountEmail('invite', person);
    expect(html).toContain('&lt;Ama&gt;');
    expect(html).not.toContain('<Ama>');
    expect(html).toContain('https://24fpsstudios.com/images/email/24fps-email-logo.png');
    expect(html).toContain(person.link);
  });
  it('reports a refused send instead of throwing', async () => {
    vi.stubGlobal('fetch', async () => new Response('bad key', { status: 401 }));
    expect((await sendEmail({ BREVO_API_KEY: 'k' }, message)).ok).toBe(false);
    vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
    expect((await sendEmail({ BREVO_API_KEY: 'k' }, message)).ok).toBe(false);
  });
  it('sends as info@ and fails cleanly without a key', async () => {
    let body: any;
    vi.stubGlobal('fetch', async (_: string, init: any) => { body = JSON.parse(init.body); return new Response('{}', { status: 201 }); });
    expect(await sendEmail({ BREVO_API_KEY: 'k' }, message)).toEqual({ ok: true });
    expect(body.sender).toEqual({ name: '24fps', email: 'info@24fpsstudios.com' });
    expect((await sendEmail({}, message)).ok).toBe(false);
  });
});
