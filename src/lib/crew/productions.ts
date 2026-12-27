// Productions. Coordinators run everything, a department's lead runs that
// department, and the people in it move their own tasks and add files.

import { changeRow, readRow } from '../admin/access';
import { cleanHtml } from './classroom';
import { merge } from './sync';
import type { Actor } from './dues';

type Row = Record<string, any>;
const KEY = 'productions';
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const inDept = (d: Row, key: string) => d.lead === key || (d.members ?? []).includes(key);

export const readProductions = async (db: any): Promise<Row[]> => (await readRow(db, KEY)) ?? [];

/** Coordinators see all of them; everyone else only the departments they are in. */
export const productionsFor = (all: Row[], actor: Actor): Row[] =>
  actor.co ? all : all
    .map((p) => ({ ...p, depts: p.depts.filter((d: Row) => inDept(d, actor.key)) }))
    .filter((p) => p.depts.length);

/** Whether one person's department changes are theirs to make. */
function deptAllowed(before: Row, after: Row, actor: Actor): boolean {
  if (same(before, after)) return true;
  if (!inDept(before, actor.key)) return false;
  if (before.lead === actor.key) return before.lead === after.lead && before.name === after.name && before.id === after.id;
  // A member: their own tasks' progress, and files they add.
  const { tasks: t1 = [], files: f1 = [], ...rest1 } = before, { tasks: t2 = [], files: f2 = [], ...rest2 } = after;
  if (!same(rest1, rest2) || t1.length !== t2.length) return false;
  const tasksOk = t1.every((t: Row) => {
    const now = t2.find((x: Row) => x.id === t.id);
    if (!now) return false;
    if (same(t, now)) return true;
    const { st: _a, doneAt: _b, rv: _c, ...one } = t, { st, doneAt: _e, rv: _f, ...two } = now;
    // Only the reviewer marks a task done.
    return t.who === actor.key && st !== 'done' && t.st !== 'done' && same(one, two);
  });
  const filesOk = f1.every((f: Row) => {
    const now = f2.find((x: Row) => x.id === f.id);
    if (!now) return f.vers.every((v: Row) => v.by === actor.key);
    return same(f.vers, now.vers.slice(0, f.vers.length)) && now.vers.slice(f.vers.length).every((v: Row) => v.by === actor.key);
  }) && f2.filter((f: Row) => !f1.some((x: Row) => x.id === f.id)).every((f: Row) => f.vers.every((v: Row) => v.by === actor.key));
  return tasksOk && filesOk;
}

function allowed(before: Row[], after: Row[], actor: Actor): boolean {
  if (actor.co) return true;
  if (before.length !== after.length) return false;
  return before.every((p) => {
    const now = after.find((x) => x.id === p.id);
    if (!now) return false;
    const { depts: d1, ...one } = p, { depts: d2, ...two } = now;
    return same(one, two) && d1.length === d2.length
      && d1.every((d: Row) => { const n = d2.find((x: Row) => x.id === d.id); return !!n && deptAllowed(d, n, actor); });
  });
}

/** Formatted text is cleaned before it is stored. */
const tidy = (all: Row[]) => all.map((p) => ({ ...p, desc: cleanHtml(p.desc), depts: p.depts.map((d: Row) => ({ ...d, brief: cleanHtml(d.brief) })) }));

export async function saveProductions(db: any, base: Row[], next: Row[], actor: Actor): Promise<{ ok: true; before: Row[]; after: Row[] } | { ok: false; error: string }> {
  if (!Array.isArray(base) || !Array.isArray(next) || JSON.stringify(next).length > 600_000) return { ok: false, error: 'That did not work.' };
  let result: { ok: true; before: Row[]; after: Row[] } | { ok: false; error: string } = { ok: false, error: 'That did not save.' };
  await changeRow(db, KEY, (stored: Row[] | undefined) => {
    const current = stored ?? [];
    const merged = merge(current, base, next);
    if (!allowed(current, merged, actor)) { result = { ok: false, error: 'Only a coordinator or your department lead can change that.' }; return current; }
    const after = tidy(merged);
    result = { ok: true, before: current, after };
    return after;
  });
  return result;
}

export const productionKeys = (all: Row[]): string[] =>
  all.flatMap((p) => p.depts.flatMap((d: Row) => (d.files ?? []).flatMap((f: Row) => f.vers.map((v: Row) => String(v.key ?? ''))))).filter(Boolean);
