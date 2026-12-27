import { describe, expect, it } from 'vitest';
import { fakeDb } from './fakes';
import { device, listActivity, record } from '../../src/lib/admin/activity';

const at = (m: number) => new Date(Date.UTC(2026, 11, 26, 10, m));
const EDGE = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 Edg/140.0';

describe('sign-in activity', () => {
  it('names the browser and machine', () => {
    expect(device(EDGE)).toBe('Edge on Windows');
    expect(device('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1')).toBe('Safari on iPhone');
  });

  it('keeps when each visit began, was last used and ended', async () => {
    const db = fakeDb();
    await record(db, 'crew', 'u1', 'aaaa', 'in', EDGE, at(0));
    await record(db, 'crew', 'u1', 'aaaa', 'seen', EDGE, at(20));
    await record(db, 'crew', 'u1', 'aaaa', 'out', EDGE, at(30));
    await record(db, 'crew', 'u1', 'bbbb', 'in', EDGE, at(40));
    const [a] = await listActivity(db);
    expect(a).toMatchObject({ kind: 'crew', id: 'u1', last: at(40).toISOString() });
    expect(a.visits.map((v) => [v.in, v.out ?? null])).toEqual([[at(40).toISOString(), null], [at(0).toISOString(), at(30).toISOString()]]);
  });

  it('notes someone already signed in without inventing when they did', async () => {
    const db = fakeDb();
    await record(db, 'admin', 'u2', 'cccc', 'seen', EDGE, at(5));
    expect((await listActivity(db))[0].visits[0].in).toBeNull();
  });

  it('forgets visits after 90 days and keeps 30 at most', async () => {
    const db = fakeDb();
    await record(db, 'admin', 'u3', 'old', 'in', EDGE, new Date('2026-08-01'));
    for (let i = 0; i < 35; i++) await record(db, 'admin', 'u3', `s${i}`, 'in', EDGE, at(i));
    const [a] = await listActivity(db);
    expect(a.visits).toHaveLength(30);
    expect(a.visits.some((v) => v.sid === 'old')).toBe(false);
  });
});
