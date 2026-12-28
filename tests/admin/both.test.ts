import { describe, expect, it } from 'vitest';
import { adminByEmail, sharedDomain, theOtherSide } from '../../src/lib/admin/both';
import { pairSignedIn } from '../../src/lib/admin/link';
import { fakeDb } from './fakes';

const crew = (patch: Record<string, unknown> = {}) => ({ key: 'crew:c1', version: 1, data: { id: 'c1', email: 'ama@example.test', joinedAt: '2026-01-01', off: false, ...patch } });
const seed = (patch: Record<string, unknown> = {}, links: unknown[] = []) => fakeDb({
  admin_users: [{ id: 'a1', username: 'ama', email: 'Ama@Example.test', session_version: 1 }],
  admin_store: [crew(patch), { key: 'links', version: 1, data: links }],
});

describe('one sign-in for the admin and Crew', () => {
  it('finds the admin account for a Google email', async () => {
    expect((await adminByEmail(seed(), 'ama@example.test'))?.id).toBe('a1');
    expect(await adminByEmail(seed(), 'who@example.test')).toBeNull();
  });
  it('opens the other side by email when Google proved the email', async () => {
    expect((await theOtherSide(seed(), 'admin', { id: 'a1', email: 'ama@example.test' }, true))?.id).toBe('c1');
    expect((await theOtherSide(seed(), 'crew', { id: 'c1', email: 'ama@example.test' }, true))?.id).toBe('a1');
  });
  it('needs the two accounts to be paired after a password', async () => {
    expect(await theOtherSide(seed(), 'crew', { id: 'c1', email: 'ama@example.test' }, false)).toBeNull();
    const db = seed({}, [{ admin: 'a1', crew: 'c1' }]);
    expect((await theOtherSide(db, 'crew', { id: 'c1', email: 'ama@example.test' }, false))?.id).toBe('a1');
    expect((await theOtherSide(db, 'admin', { id: 'a1', email: 'ama@example.test' }, false))?.id).toBe('c1');
  });
  it('never opens Crew for someone switched off or not yet joined', async () => {
    for (const patch of [{ off: true }, { joinedAt: null }])
      expect(await theOtherSide(seed(patch), 'admin', { id: 'a1', email: 'ama@example.test' }, true)).toBeNull();
  });
  it('shares the cookie across 24FPS addresses only', () => {
    expect(sharedDomain(new Request('https://admin.24fpsstudios.com/'))).toEqual({ domain: '24fpsstudios.com' });
    expect(sharedDomain(new Request('http://localhost:4321/'))).toEqual({});
    expect(sharedDomain(new Request('https://evil24fpsstudios.com/'))).toEqual({});
  });
});

describe('one password for both', () => {
  const links = (db: any) => db.tables.admin_store.find((r: any) => r.key === 'links').data;
  it('pairs someone signed in to both with the same email, once', async () => {
    const db = seed();
    await pairSignedIn(db, 'a1', 'Ama@Example.test', { id: 'c1', email: 'ama@example.test' });
    await pairSignedIn(db, 'a1', 'Ama@Example.test', { id: 'c1', email: 'ama@example.test' });
    expect(links(db)).toEqual([{ admin: 'a1', crew: 'c1' }]);
  });
  it('never pairs two different emails', async () => {
    const db = seed();
    await pairSignedIn(db, 'a1', 'ama@example.test', { id: 'c1', email: 'kofi@example.test' });
    await pairSignedIn(db, 'a1', '', { id: 'c1', email: '' });
    expect(links(db)).toEqual([]);
  });
});
