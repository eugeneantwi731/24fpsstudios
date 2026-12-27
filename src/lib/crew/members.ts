// The Members page: coordinators' private notes and the at-risk rule. Members
// are never sent either of these.

import { changeRow, readRow } from '../admin/access';
import { num, type Viewer } from './classroom';

interface Note { id: number; by: string; byUid: string; ts: number; text: string }
export interface Rule { row: number; pct: number; min: number }
export const RULE: Rule = { row: 3, pct: 50, min: 4 };

const NOTES = 'mbnotes', RULES = 'classrule';

export async function membersView(db: any, viewer: Viewer) {
  const rule: Rule = (await readRow(db, RULES)) ?? RULE;
  if (!viewer.co) return { MB_NOTES: {}, rule };
  const stored: Record<string, Note[]> = (await readRow(db, NOTES)) ?? {};
  const MB_NOTES = Object.fromEntries(Object.entries(stored).map(([uid, list]) => [num(uid), list.map((n) => ({ id: n.id, by: n.by, ts: n.ts, text: n.text }))]));
  return { MB_NOTES, rule };
}

export async function membersOp(db: any, viewer: Viewer, op: any, people: { uid: string }[], now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!viewer.co) return { ok: false, error: 'Only coordinators can do that.' };
  if (op.op === 'mb-rule') {
    const bounds = { row: [1, 20], pct: [1, 100], min: [1, 50] } as const;
    const key = op.key as keyof Rule, value = Math.round(Number(op.value));
    if (!bounds[key] || !(value >= bounds[key][0] && value <= bounds[key][1])) return { ok: false, error: 'That rule is not possible.' };
    await changeRow(db, RULES, (rule: Rule | undefined) => ({ ...(rule ?? RULE), [key]: value }));
    return { ok: true };
  }
  const uid = people.find((p) => num(p.uid) === Number(op.who))?.uid;
  if (!uid) return { ok: false, error: 'That person is no longer there.' };
  const text = String(op.text ?? '').trim().slice(0, 1000);
  if (op.op === 'mb-note' && !text) return { ok: false, error: 'Write something first.' };
  await changeRow(db, NOTES, (all: Record<string, Note[]> | undefined) => {
    const next = { ...(all ?? {}) };
    const list = next[uid] ?? [];
    next[uid] = op.op === 'mb-note'
      ? [...list, { id: now.getTime(), by: viewer.name, byUid: viewer.uid, ts: now.getTime(), text }]
      // Only the person who wrote a note removes it.
      : list.filter((n) => !(n.id === Number(op.id) && n.byUid === viewer.uid));
    return next;
  });
  return { ok: true };
}
