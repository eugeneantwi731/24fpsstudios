import { describe, expect, it } from 'vitest';
import { createSession, destroySession, readSession, resolveSession } from '../../src/lib/admin/sessions';
import { fakeKv, fakeDb } from './fakes';

const user = { id: 'u1', username: 'ama', name: 'Ama', role: 'editor', session_version: 1, must_change_password: false };

describe('sessions', () => {
  it('reads back a new session and forgets a destroyed one', async () => {
    const kv = fakeKv();
    const token = await createSession(kv, user, false);
    expect(await readSession(kv, token)).toMatchObject({ userId: 'u1', version: 1 });
    await destroySession(kv, token);
    expect(await readSession(kv, token)).toBeNull();
  });
  it('lasts 12 hours, or 400 days when kept signed in', async () => {
    const kv = fakeKv();
    await createSession(kv, user, false);
    await createSession(kv, user, true);
    expect(kv.ttls).toEqual([12 * 3600, 400 * 86400]);
  });
  it('reflects the current role on the next request', async () => {
    const kv = fakeKv();
    const db = fakeDb({ admin_users: [{ ...user, role: 'admin' }] });
    const token = await createSession(kv, user, false);
    expect((await resolveSession(db, kv, token))?.role).toBe('admin');
  });
  it('refuses a session after the version is raised or the account removed', async () => {
    const kv = fakeKv();
    const token = await createSession(kv, user, false);
    expect(await resolveSession(fakeDb({ admin_users: [{ ...user, session_version: 2 }] }), kv, token)).toBeNull();
    expect(await resolveSession(fakeDb({ admin_users: [] }), kv, token)).toBeNull();
  });
});
