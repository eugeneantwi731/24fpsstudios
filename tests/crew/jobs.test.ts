import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { once } from '../../src/lib/crew/events';
import { wants } from '../../src/lib/crew/settings';
import { runJobs } from '../../src/lib/crew/jobs';

describe('jobs', () => {
  it('sends each thing once', async () => {
    const db = fakeDb();
    expect(await once(db, 'due:1')).toBe(true);
    expect(await once(db, 'due:1')).toBe(false);
  });
  it('emails about missed chat only when switched on', () => {
    expect(wants({ prefs: {} }, 'chat')).toBe(false);
    expect(wants({ prefs: {} }, 'challenges')).toBe(false);
    for (const kind of ['dues', 'deadlines', 'announcements']) expect(wants({ prefs: {} }, kind)).toBe(true);
  });
  it('runs at most every quarter hour, and the daily work once a day', async () => {
    const db = fakeDb({ members: [], join_submissions: [], member_submissions: [], admin_users: [] });
    const at = (t: string) => runJobs({}, db, new Date(t));
    expect(await at('2026-12-26T07:00:00Z')).toMatchObject({ ran: true, daily: true, failed: [] });
    expect(await at('2026-12-26T07:05:00Z')).toEqual({ ran: false });
    expect(await at('2026-12-26T08:00:00Z')).toMatchObject({ ran: true, daily: false });
  });
});
