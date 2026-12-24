import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendEmail } from '../../src/lib/admin/email';

// The network is the only thing replaced: nothing real is sent.
const sent: any[] = [];
let refuse = false;
vi.mock('worker-mailer', () => ({
  WorkerMailer: { connect: async (options: any) => { if (refuse) throw new Error('bad password'); return { send: async (m: any) => { sent.push({ options, m }); }, close: async () => {} }; } },
}));

const gmail = { GMAIL_USER: 'info@example.com', GMAIL_APP_PASSWORD: 'not-a-real-one' };
const message = { to: 'sam@example.com', subject: 'Hello', html: '<p>Hi</p>' };

describe('sending through the Gmail account the site already has', () => {
  beforeEach(() => { sent.length = 0; refuse = false; });

  it('sends from that account when there is no Brevo key', async () => {
    expect(await sendEmail(gmail, message)).toEqual({ ok: true });
    expect(sent[0].options.host).toBe('smtp.gmail.com');
    expect(sent[0].m).toMatchObject({ from: { name: '24fps', email: 'info@example.com' }, to: { email: 'sam@example.com' }, subject: 'Hello', html: '<p>Hi</p>' });
  });

  it('says so when Gmail refuses', async () => {
    refuse = true;
    expect(await sendEmail(gmail, message)).toEqual({ ok: false, error: 'Could not send through Gmail: bad password' });
  });

  it('says email is not set up with neither', async () => {
    expect(await sendEmail({}, message)).toEqual({ ok: false, error: 'Email is not set up yet: GMAIL_USER and GMAIL_APP_PASSWORD are missing.' });
  });
});
