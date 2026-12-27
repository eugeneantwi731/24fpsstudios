import { describe, expect, it, vi } from 'vitest';

const sent = vi.hoisted(() => vi.fn(async () => true));
const row = { id: 's1', email: 'ama@example.test', name: 'Ama Owusu', created_at: new Date().toISOString() };
vi.mock('../../src/lib/crew/mail', () => ({ mail: sent }));
vi.mock('../../src/lib/crew/later', () => ({ later: async () => {} }));
vi.mock('../../src/lib/public/form-copy', () => ({ claimCopy: async () => true, answers: () => ({}) }));
vi.mock('../../src/lib/supabase-admin', () => ({
  getAdminSupabase: () => ({ from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [row] }) }) }) }) }) }),
}));

const { POST } = await import('../../src/pages/api/member-edit');
const ask = (body: object) => POST({ locals: {}, request: new Request('https://24fpsstudios.com/api/member-edit', { method: 'POST', body: JSON.stringify({ newFor: row.email, ...body }) }) } as any);

describe('the copy of the member form', () => {
  it('is not sent when they untick it', async () => {
    await ask({ copy: false });
    expect(sent).not.toHaveBeenCalled();
  });
  it('is sent when it stays ticked', async () => {
    await ask({ copy: true });
    expect(sent).toHaveBeenCalledOnce();
  });
});
