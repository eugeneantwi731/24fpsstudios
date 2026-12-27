import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { announceOp, announceView, listAnnounce } from '../../src/lib/crew/announce';
import { apply, num, type Person, type Viewer } from '../../src/lib/crew/classroom';

const AMA = '11111111-1111-4111-8111-111111111111';
const DOC = '44444444-4444-4444-8444-444444444444';
const BOSS = '33333333-3333-4333-8333-333333333333';
const people: Person[] = [
  { uid: AMA, name: 'Ama Boateng', cat: 'student' }, { uid: DOC, name: 'Dr Mensah', cat: 'faculty' }, { uid: BOSS, name: 'Sam Yao', cat: 'student', staff: true },
];
const doc: Viewer = { uid: DOC, name: 'Dr Mensah', staff: true, co: false };
const boss: Viewer = { uid: BOSS, name: 'Sam Yao', staff: true, co: true };

describe('faculty', () => {
  it('posts classwork like a coordinator', () => {
    const r = apply(null, doc, { op: 'save', c: { title: 'Walk cycle', brief: '<p>Go</p>', state: 'live' } }, people);
    expect(r.ok).toBe(true);
  });

  it('cannot post announcements or remove other people\'s comments', async () => {
    const db = fakeDb();
    expect((await announceOp(db, doc, { op: 'ann-post', text: 'Hi', aud: 'all' }, people)).ok).toBe(false);
    await announceOp(db, boss, { op: 'ann-post', text: 'Hi', aud: 'all' }, people);
    const a = (await listAnnounce(db))[0];
    await announceOp(db, boss, { op: 'ann-comment', id: a.id, text: 'note' }, people);
    const c = (await listAnnounce(db))[0].com[0];
    expect((await announceOp(db, doc, { op: 'ann-cdel', id: a.id, comment: c.id }, people)).ok).toBe(false);
  });

  it('does not see announcements for other groups, and counts as having seen its own', async () => {
    const db = fakeDb();
    await announceOp(db, boss, { op: 'ann-post', text: 'Group', aud: 3, to: [num(AMA)] }, people);
    await announceOp(db, boss, { op: 'ann-post', text: 'All', aud: 'all' }, people);
    expect(announceView(await listAnnounce(db), doc, people)).toHaveLength(1);
    await announceOp(db, doc, { op: 'ann-seen' }, people);
    expect(announceView(await listAnnounce(db), boss, people).at(-1)!.seen).toEqual([`m${num(DOC)}`]);
  });
});
