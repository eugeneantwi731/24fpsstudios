import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { productionsFor, readProductions, saveProductions } from '../../src/lib/crew/productions';

const co = { key: 's:Sam', num: 1, co: true }, lead = { key: 'm2', num: 2, co: false }, ama = { key: 'm3', num: 3, co: false }, out = { key: 'm9', num: 9, co: false };
const start = () => [{ id: 1, name: 'Film', desc: '', state: 'active', depts: [
  { id: 11, name: 'Story', lead: 'm2', members: ['m3'], brief: '', files: [], tasks: [{ id: 1, t: 'Board', who: 'm3', st: 'todo' }, { id: 2, t: 'Script', who: 'm2', st: 'todo' }] },
] }];
const edit = <T>(v: T, f: (x: any) => void): T => { const n = structuredClone(v) as any; f(n); return n; };

async function made() {
  const db = fakeDb();
  const res = await saveProductions(db, [], start(), co);
  if (!res.ok) throw new Error(res.error);
  return db;
}

describe('productions', () => {
  it('shows people only the departments they are in', () => {
    expect(productionsFor(start(), ama)).toHaveLength(1);
    expect(productionsFor(start(), out)).toEqual([]);
  });
  it('lets a member move their own task and nothing else', async () => {
    const db = await made(), base = productionsFor(await readProductions(db), ama);
    expect((await saveProductions(db, base, edit(base, (p) => { p[0].depts[0].tasks[0].st = 'review'; }), ama)).ok).toBe(true);
    const now = await readProductions(db);
    for (const bad of [
      edit(now, (p) => { p[0].depts[0].tasks[0].st = 'done'; }),
      edit(now, (p) => { p[0].depts[0].tasks[1].st = 'doing'; }),
      edit(now, (p) => { p[0].depts[0].members.push('m9'); }),
      edit(now, (p) => { p[0].name = 'Mine'; }),
      edit(now, (p) => { p.pop(); }),
    ]) expect((await saveProductions(db, now, bad, ama)).ok).toBe(false);
  });
  it('lets the lead run the department, and keeps both changes when two save at once', async () => {
    const db = await made(), base = await readProductions(db);
    await saveProductions(db, base, edit(base, (p) => { p[0].depts[0].tasks[0].st = 'doing'; }), ama);
    await saveProductions(db, base, edit(base, (p) => { p[0].depts[0].tasks.push({ id: 3, t: 'New', who: 'm2' }); }), lead);
    const tasks = (await readProductions(db))[0].depts[0].tasks;
    expect(tasks.map((t: any) => [t.id, t.st])).toEqual([[1, 'doing'], [2, 'todo'], [3, undefined]]);
  });
});
