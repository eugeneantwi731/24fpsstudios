import { describe, expect, it } from 'vitest';
import { notify } from '../../src/lib/admin/notify';
import { fakeDb } from './fakes';

const at = (t: string) => new Date(`2026-12-23T${t}:00Z`);
const ALL = { apps: true, messages: true, profiles: true };
const person = (email: string, more: object = {}) =>
  ({ id: email, email, role: 'admin', mail: ALL, notify_when: 'now', ...more }) as any;
function setup(people: any[], apps: any[] = [], state?: object) {
  const prefs = Object.fromEntries(people.map((p) => [p.id, { mail: p.mail }]));
  const perm = Object.fromEntries(people.filter((p) => p.perm).map((p) => [p.id, p.perm]));
  const db = fakeDb({ admin_users: people, join_submissions: apps, member_submissions: [], admin_store: [{ key: 'access', data: { prefs, perm }, version: 1 }, ...(state ? [{ key: 'notify', data: state, version: 1 }] : [])] });
  const sent: any[] = [];
  return { db, sent, send: async (m: any) => { sent.push(m); return { ok: true as const }; } };
}
const app = (name: string, t: string) => ({ full_name: name, created_at: at(t).toISOString() });

describe('email notifications', () => {
  it('tells each person who asked, once', async () => {
    const { db, sent, send } = setup([person('a@x.test'), person('b@x.test', { mail: {} }), person('', { id: 'none' })], [app('Ama <Sample>', '09:58')]);
    await notify(db, send, at('10:00'));
    await notify(db, send, at('10:01'));
    expect(sent.map((m) => m.to)).toEqual(['a@x.test']);
    expect(sent[0].subject).toBe('New application: Ama <Sample>');
    expect(sent[0].html).toContain('Ama &lt;Sample&gt;');
    expect(sent[0].html).toContain('https://admin.24fpsstudios.com/#applications');
  });

  it('sends nothing until someone turns it on', async () => {
    const { db, sent, send } = setup([person('a@x.test', { mail: undefined })], [app('Ama', '09:58')]);
    await notify(db, send, at('10:00'));
    expect(sent).toEqual([]);
  });

  it('tells an editor about applications and profiles only once they may act on them', async () => {
    const { db, sent, send } = setup([person('e@x.test', { role: 'editor' }), person('c@x.test', { role: 'editor', perm: { decide: true } })], [app('Ama', '09:58')]);
    db.tables.member_submissions.push({ name: 'Kofi', status: 'pending', created_at: at('09:59').toISOString() });
    await notify(db, send, at('10:00'));
    expect(sent.map((m) => [m.to, m.subject])).toEqual([['c@x.test', 'New application: Ama']]);
  });

  it('covers messages and profiles', async () => {
    const { db, sent, send } = setup([person('a@x.test')]);
    db.tables.member_submissions.push({ name: 'Kofi', status: 'pending', created_at: at('09:59').toISOString() });
    db.tables.admin_store.push({ key: 'messages', data: [{ name: 'Esi', subject: 'Hello', at: at('09:59').toISOString() }], version: 1 });
    await notify(db, send, at('10:00'));
    expect(sent.map((m) => m.subject).sort()).toEqual(['New message from Esi', 'New profile to approve: Kofi']);
  });

  it('sends one email when a lot arrive together', async () => {
    const { db, sent, send } = setup([person('a@x.test')], Array.from({ length: 8 }, (_, i) => app(`P${i}`, '09:59')));
    await notify(db, send, at('10:00'));
    expect(sent.map((m) => m.subject)).toEqual(['8 new things on 24fps']);
  });

  it('saves the once-a-day people for one evening email', async () => {
    const { db, sent, send } = setup([person('a@x.test', { notify_when: 'daily' })], [app('Ama', '09:00'), app('Kofi', '11:00')],
      { now: at('08:00').toISOString(), daily: '2026-12-22T18:00:00.000Z' });
    await notify(db, send, at('12:00'));
    expect(sent).toEqual([]);
    await notify(db, send, at('18:05'));
    await notify(db, send, at('19:00'));
    expect(sent.map((m) => m.subject)).toEqual(['Today on 24fps: 2 new things']);
    expect(sent[0].html).toContain('Kofi');
  });

  it('includes changes someone sent back', async () => {
    const { db, sent, send } = setup([person('a@x.test'), person('d@x.test', { notify_when: 'daily' })], [],
      { now: at('08:00').toISOString(), daily: '2026-12-22T18:00:00.000Z' });
    await notify(db, send, at('10:00'), 'Ama sent their changes');
    await notify(db, send, at('18:05'));
    expect(sent.map((m) => m.to)).toEqual(['a@x.test', 'd@x.test']);
    expect(sent[1].html).toContain('Ama sent their changes');
  });
});
