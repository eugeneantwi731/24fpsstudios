import { describe, expect, it } from 'vitest';
import { updateAccount } from '../../src/lib/admin/people';
import { fakeDb } from './fakes';

describe('your own photo', () => {
  it('is stored and remembered', async () => {
    const d: any = fakeDb({ admin_users: [{ id: 'u1', name: 'Nana', username: 'nana', role: 'admin', email: null, role_line: 'Lead', session_version: 1, password_hash: 'x' }], history: [], admin_tokens: [] });
    d.storage = { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: (p: string) => ({ data: { publicUrl: `https://files.test/${p}` } }) }) };
    const res = await updateAccount(d, { id: 'u1', role: 'admin' }, { name: 'Nana', roleLine: 'Lead', photo: 'data:image/jpeg;base64,/9j/4AAQ' });
    expect(res.ok).toBe(true);
    expect(d.tables.admin_users[0].photo_url).toContain('https://files.test/');
  });
});
