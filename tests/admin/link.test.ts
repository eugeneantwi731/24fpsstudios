import { describe, expect, it } from 'vitest';
import { addPerson } from '../../src/lib/admin/people';
import { passwordChanged } from '../../src/lib/admin/link';
import { hashPassword, verifyPassword } from '../../src/lib/auth';
import { fakeDb } from './fakes';

const main = { id: 'm', role: 'main_admin' as const };
const env = { BREVO_API_KEY: 'k', ADMIN_BASE_URL: 'https://x.test' };

async function seed() {
  const account = { id: 'c1', email: 'ama@example.test', first: 'Ama', last: 'Owusu', passwordHash: await hashPassword('crew-pass-1'), joinedAt: '2026-01-01', off: false, sessionVersion: 1 };
  return fakeDb({ admin_users: [{ id: 'm', username: 'main', name: 'Main', role: 'main_admin', session_version: 1 }], admin_store: [{ key: 'crew:c1', data: account, version: 1 }], history: [], auth_tokens: [] });
}

describe('promoting a Crew member', () => {
  it('gives the admin account the password they already use, with no invite', async () => {
    const db = await seed();
    const res = await addPerson(db, env, main, { name: 'Ama Owusu', username: 'ama', email: 'Ama@example.test', role: 'editor' });
    expect(res).toMatchObject({ ok: true, emailSent: false });
    const user = db.tables.admin_users.find((u: any) => u.username === 'ama');
    expect(user.must_change_password).toBe(false);
    expect(await verifyPassword('crew-pass-1', user.password_hash)).toBe(true);
  });
  it('keeps one password when either side changes it', async () => {
    const db = await seed();
    await addPerson(db, env, main, { name: 'Ama Owusu', username: 'ama', email: 'ama@example.test', role: 'editor' });
    const user = db.tables.admin_users.find((u: any) => u.username === 'ama');
    await passwordChanged(db, 'crew', 'c1', await hashPassword('new-from-crew'));
    expect(await verifyPassword('new-from-crew', db.tables.admin_users.find((u: any) => u.id === user.id).password_hash)).toBe(true);
    await passwordChanged(db, 'admin', user.id, await hashPassword('new-from-admin'));
    expect(await verifyPassword('new-from-admin', db.tables.admin_store.find((r: any) => r.key === 'crew:c1').data.passwordHash)).toBe(true);
  });
});
