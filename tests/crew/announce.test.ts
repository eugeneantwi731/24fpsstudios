import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { announceKeys, announceOp, announceView, listAnnounce } from '../../src/lib/crew/announce';
import { num, type Person, type Viewer } from '../../src/lib/crew/classroom';

const AMA = '11111111-1111-4111-8111-111111111111';
const KOJO = '22222222-2222-4222-8222-222222222222';
const BOSS = '33333333-3333-4333-8333-333333333333';
const people: Person[] = [
  { uid: AMA, name: 'Ama Boateng', cat: 'student' }, { uid: KOJO, name: 'Kojo Mensah', cat: 'student' }, { uid: BOSS, name: 'Sam Yao', cat: 'faculty', staff: true },
];
const ama: Viewer = { uid: AMA, name: 'Ama Boateng', staff: false };
const kojo: Viewer = { uid: KOJO, name: 'Kojo Mensah', staff: false };
const boss: Viewer = { uid: BOSS, name: 'Sam Yao', staff: true };

const post = async (db: any, extra: any = {}) => {
  const r = await announceOp(db, boss, { op: 'ann-post', text: '<p>Hello</p>', aud: 'all', ...extra }, people);
  if (!r.ok) throw new Error(r.error);
  return (await listAnnounce(db)).at(-1)!;
};

describe('announcements', () => {
  it('only coordinators post, pin or delete', async () => {
    const db = fakeDb();
    const a = await post(db);
    for (const op of ['ann-post', 'ann-edit', 'ann-pin', 'ann-coff', 'ann-del'])
      expect((await announceOp(db, ama, { op, id: a.id, text: 'x' }, people)).ok).toBe(false);
  });

  it('shows one meant for a group only to that group and coordinators', async () => {
    const db = fakeDb();
    await post(db, { aud: 7, to: [num(KOJO)], files: [{ n: 'a.pdf', key: `classroom/${BOSS}/x/a.pdf`, size: 9 }] });
    const all = await listAnnounce(db);
    expect(announceView(all, ama, people)).toHaveLength(0);
    expect(announceView(all, kojo, people)).toHaveLength(1);
    expect(announceView(all, boss, people)).toHaveLength(1);
    expect(announceKeys(all, ama)).toEqual([]);
    expect(announceKeys(all, kojo)).toHaveLength(1);
  });

  it('takes comments unless they are off, and lets people remove their own', async () => {
    const db = fakeDb();
    const a = await post(db);
    expect((await announceOp(db, ama, { op: 'ann-comment', id: a.id, text: 'Thanks' }, people)).ok).toBe(true);
    const c = (await listAnnounce(db))[0].com[0];
    expect((await announceOp(db, kojo, { op: 'ann-cdel', id: a.id, comment: c.id }, people)).ok).toBe(false);
    await announceOp(db, boss, { op: 'ann-coff', id: a.id }, people);
    expect((await announceOp(db, kojo, { op: 'ann-comment', id: a.id, text: 'late' }, people)).ok).toBe(false);
    expect((await announceOp(db, ama, { op: 'ann-cdel', id: a.id, comment: c.id }, people)).ok).toBe(true);
  });

  it('counts who has seen it and tells members nothing about the others', async () => {
    const db = fakeDb();
    await post(db);
    await announceOp(db, ama, { op: 'ann-seen' }, people);
    await announceOp(db, ama, { op: 'ann-seen' }, people);
    expect(announceView(await listAnnounce(db), boss, people)[0].seen).toEqual([`m${num(AMA)}`]);
    expect(announceView(await listAnnounce(db), kojo, people)[0].seen).toEqual([]);
  });
});
