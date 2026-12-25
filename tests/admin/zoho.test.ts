import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendEmail } from '../../src/lib/admin/email';

// The network is the only thing replaced: nothing real is sent.
const sent: any[] = [];
let refuse: string[] = [];
let unknownSender = '';
vi.mock('worker-mailer', () => ({
  WorkerMailer: { connect: async (options: any) => { if (refuse.includes(options.host)) throw new Error('535 not accepted'); return { send: async (m: any) => { if (m.from.email === unknownSender) throw new Error('553 not allowed'); sent.push({ options, m }); } }; } },
}));

const zoho = { SMTP_PASSWORD: 'not-a-real-one' };
const message = { to: 'sam@example.com', subject: 'Hello', html: '<p>Hi</p>' };

describe('sending through the Zoho mailbox', () => {
  beforeEach(() => { sent.length = 0; refuse = []; unknownSender = ''; });

  it('sends from an alias, and from info@ while Zoho does not have it', async () => {
    await sendEmail(zoho, { ...message, from: 'accounts@24fpsstudios.com' });
    unknownSender = 'no-reply@24fpsstudios.com';
    expect(await sendEmail(zoho, { ...message, from: unknownSender })).toEqual({ ok: true });
    expect(sent.map((s) => s.m.from.email)).toEqual(['accounts@24fpsstudios.com', 'info@24fpsstudios.com']);
  });

  it('signs in as info@ and sends from it', async () => {
    expect(await sendEmail(zoho, message)).toEqual({ ok: true });
    expect(sent[0].options).toMatchObject({ host: 'smtppro.zoho.com', port: 465, secure: true, credentials: { username: 'info@24fpsstudios.com' } });
    expect(sent[0].m).toMatchObject({ from: { name: '24fps', email: 'info@24fpsstudios.com' }, to: { email: 'sam@example.com' } });
  });

  it('tries the other Zoho server when the first will not sign in', async () => {
    refuse = ['smtppro.zoho.com'];
    expect(await sendEmail(zoho, message)).toEqual({ ok: true });
    expect(sent.map((s) => s.options.host)).toEqual(['smtp.zoho.com']);
  });

  it('says why when Zoho refuses', async () => {
    refuse = ['smtppro.zoho.com', 'smtp.zoho.com'];
    expect(await sendEmail(zoho, message)).toEqual({ ok: false, error: 'Could not send through Zoho: 535 not accepted' });
  });

  it('says what is missing', async () => {
    expect(await sendEmail({}, message)).toEqual({ ok: false, error: 'Email is not set up yet: SMTP_PASSWORD is missing in Cloudflare.' });
  });
});
