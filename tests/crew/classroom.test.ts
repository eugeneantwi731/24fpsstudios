import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { apply, canOpen, cleanHtml, listClasses, num, runOp, view, type Challenge, type Person, type Viewer } from '../../src/lib/crew/classroom';

const AMA = '11111111-1111-4111-8111-111111111111';
const KOJO = '22222222-2222-4222-8222-222222222222';
const BOSS = '33333333-3333-4333-8333-333333333333';
const people: Person[] = [
  { uid: AMA, name: 'Ama Boateng', cat: 'student' },
  { uid: KOJO, name: 'Kojo Mensah', cat: 'student' },
  { uid: BOSS, name: 'Sam Yao', cat: 'faculty' },
];
const ama: Viewer = { uid: AMA, name: 'Ama Boateng', staff: false };
const kojo: Viewer = { uid: KOJO, name: 'Kojo Mensah', staff: false };
const boss: Viewer = { uid: BOSS, name: 'Sam Yao', staff: true };
const now = new Date('2026-12-27T10:00:00Z');

const make = (patch: any = {}): Challenge => {
  const r = apply(null, boss, { op: 'save', c: { title: 'Bounce', brief: '<p>Go</p>', due: '2026-12-30', who: 'all', state: 'live', ...patch } }, people, now);
  if (!r.ok) throw new Error(r.error);
  return r.c;
};
const run = (c: Challenge, who: Viewer, op: any, at = now) => {
  const r = apply(c, who, op, people, at);
  if (!r.ok) throw new Error(r.error);
  return r.c;
};
const mine = (who: string, n = 'ball.png') => ({ n, key: `classroom/${who}/aaaa/${n}` });

describe('classroom', () => {
  it('shows a member only what was sent to them, and only their own work and feedback', () => {
    let c = make();
    c = run(c, ama, { op: 'send', files: [mine(AMA)], link: '', note: 'mine' });
    c = run(c, kojo, { op: 'send', files: [mine(KOJO, 'kojo.png')], link: '', note: 'secret' });
    c = run(c, boss, { op: 'feedback', sub: c.subs[1].id, text: 'private words', st: 'again' });
    const seen = view([c, make({ state: 'draft' }), make({ who: 'pick', pick: [num(KOJO)] })], ama, people, now);
    expect(seen.CW).toHaveLength(1);
    expect(seen.CW[0].subs.map((s: any) => s.m)).toEqual([num(AMA)]);
    expect(JSON.stringify(seen)).not.toContain('secret');
    expect(JSON.stringify(seen)).not.toContain('private words');
  });

  it('gives a coordinator everything', () => {
    let c = make();
    c = run(c, ama, { op: 'send', files: [mine(AMA)], link: '', note: '' });
    expect(view([c, make({ state: 'draft' })], boss, people, now).CW).toHaveLength(2);
    expect(view([c], boss, people, now).CW[0].subs).toHaveLength(1);
  });

  it('refuses coordinator actions from a member', () => {
    const c = make();
    for (const op of ['save', 'state', 'delete', 'feedback', 'ext', 'exc', 'remind'])
      expect(apply(c, ama, { op, c: { title: 'x', brief: 'x' } }, people, now).ok).toBe(false);
    expect(apply(null, ama, { op: 'save', c: { title: 'x', brief: 'x' } }, people, now).ok).toBe(false);
  });

  it('marks late work, locks when asked, and gives one person more time', () => {
    const after = new Date('2027-01-02T10:00:00Z');
    expect(run(make(), ama, { op: 'send', files: [mine(AMA)] }, after).subs[0].late).toBe(true);
    const locked = make({ late: 'lock' });
    expect(apply(locked, ama, { op: 'send', files: [mine(AMA)] }, people, after).ok).toBe(false);
    const given = run(locked, boss, { op: 'ext', who: num(AMA), due: '2027-01-05', time: '11:59 PM' }, after);
    expect(run(given, ama, { op: 'send', files: [mine(AMA)] }, after).subs[0].late).toBe(false);
  });

  it('takes no work for a closed, hidden or excused challenge, or with someone else’s file', () => {
    expect(apply(make({ state: 'closed' }), ama, { op: 'send', files: [mine(AMA)] }, people, now).ok).toBe(false);
    expect(apply(make({ who: 'pick', pick: [num(KOJO)] }), ama, { op: 'send', files: [mine(AMA)] }, people, now).ok).toBe(false);
    expect(apply(make(), ama, { op: 'send', files: [mine(KOJO)] }, people, now).ok).toBe(false);
    expect(apply(make(), ama, { op: 'send', files: [], link: 'javascript:alert(1)' }, people, now).ok).toBe(false);
    expect(apply(make(), ama, { op: 'send', files: [], link: '' }, people, now).ok).toBe(false);
  });

  it('opens a scheduled challenge once its time has passed', () => {
    const c = make({ state: 'scheduled', sched: { date: '2026-12-28', time: '8:00 AM' } });
    expect(view([c], ama, people, now).CW).toHaveLength(0);
    expect(view([c], ama, people, new Date('2026-12-28T09:00:00Z')).CW[0].state).toBe('live');
  });

  it('keeps members to their own messages; coordinators can remove any', () => {
    let c = run(make(), kojo, { op: 'post', text: 'hi' });
    const id = c.disc[0].id;
    expect(apply(c, ama, { op: 'edit', msg: id, text: 'changed' }, people, now).ok).toBe(false);
    expect(apply(c, ama, { op: 'unpost', msg: id }, people, now).ok).toBe(false);
    expect(apply(c, ama, { op: 'pin', msg: id }, people, now).ok).toBe(false);
    expect(run(c, boss, { op: 'unpost', msg: id }).disc).toHaveLength(0);
    expect(apply(make({ discOff: true }), ama, { op: 'post', text: 'hi' }, people, now).ok).toBe(false);
  });

  it('only lets a member open their own work and the shared files of their challenges', () => {
    let c = make({ files: [mine(BOSS, 'ref.pdf')] });
    c = run(c, kojo, { op: 'send', files: [mine(KOJO, 'kojo.png')] });
    expect(canOpen([c], ama, mine(BOSS, 'ref.pdf').key, people, now)).toBe(true);
    expect(canOpen([c], ama, mine(KOJO, 'kojo.png').key, people, now)).toBe(false);
    expect(canOpen([c], kojo, mine(KOJO, 'kojo.png').key, people, now)).toBe(true);
    expect(canOpen([c], boss, mine(KOJO, 'kojo.png').key, people, now)).toBe(true);
    expect(canOpen([c], boss, 'answers/1/x/y.pdf', people, now)).toBe(false);
  });

  it('strips anything that could run from a brief or message', () => {
    const dirty = '<p onclick="x()">A <img src=x onerror=y><script>bad()</script><a href="javascript:z()">l</a> <a href="https://ok.test">ok</a></p>';
    const clean = cleanHtml(dirty);
    expect(clean).not.toMatch(/onclick|onerror|script|javascript|<img/i);
    expect(clean).toContain('href="https://ok.test"');
  });

  it('saves each challenge on its own row and does not lose a second person’s work', async () => {
    const db = fakeDb();
    const made = await runOp(db, boss, { op: 'save', c: { title: 'T', brief: 'b', state: 'live' } }, people, now);
    if (!made.ok) throw new Error(made.error);
    await runOp(db, ama, { op: 'send', id: made.id, files: [mine(AMA)] }, people, now);
    await runOp(db, kojo, { op: 'send', id: made.id, files: [mine(KOJO, 'k.png')] }, people, now);
    expect((await listClasses(db))[0].subs).toHaveLength(2);
  });
});
