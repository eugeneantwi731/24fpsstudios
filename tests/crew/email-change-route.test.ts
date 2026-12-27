import { describe, expect, it, vi } from 'vitest';

const delivered = vi.hoisted(() => ({ value: true }));
vi.mock('../../src/lib/crew/mail', () => ({ mail: vi.fn(async () => delivered.value) }));
vi.mock('../../src/lib/crew/later', () => ({ later: async () => {} }));
vi.mock('../../src/lib/crew/email-change', () => ({
  confirmEmailChange: vi.fn(),
  requestEmailChange: async () => ({ ok: true, token: 'a'.repeat(64), to: 'new@example.test', from: 'old@example.test' }),
}));
vi.mock('../../src/lib/crew/web', async (real) => ({
  ...(await real<object>()),
  setup: () => ({ env: {}, db: {} }),
  signedIn: async () => ({ id: 'a1', first: 'Abena', email: 'old@example.test' }),
}));

const { POST } = await import('../../src/pages/api/crew/[action]');
const ask = () => {
  const url = new URL('https://crew.24fpsstudios.com/api/crew/email-change');
  const body = new FormData();
  body.set('email', 'new@example.test');
  return POST({ params: { action: 'email-change' }, url, locals: {}, request: new Request(url, { method: 'POST', body }) } as any);
};

describe('asking to change the sign-in email', () => {
  it('says the link is on its way when the email went', async () => {
    delivered.value = true;
    const res = await ask();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ to: 'new@example.test' });
  });
  it('says so when it did not', async () => {
    delivered.value = false;
    expect((await ask()).status).toBe(502);
  });
});
