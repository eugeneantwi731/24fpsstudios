// Announcements: coordinators post, the crew reads and comments. One for a group
// is only ever sent to that group.

import { changeRow, readRow } from '../admin/access';
import { cleanHtml, fileUrl, num, type Person, type Upload, type Viewer } from './classroom';

export interface Note {
  id: number; by: string; byName: string; text: string; at: string;
  /** "all", or the group it was meant for with the people who were in it. */
  aud: 'all' | number | string; to: string[];
  img: Upload[]; files: (Upload & { size: number })[]; pin: boolean; off: boolean; edited: boolean; mail: boolean;
  seen: string[]; com: { id: number; m: string; who: string; text: string; at: string }[];
}

const KEY = 'announcements';
export const listAnnounce = async (db: any): Promise<Note[]> => (await readRow(db, KEY)) ?? [];

/** Faculty teach but do not run the group. */
const runs = (v: Viewer) => v.co ?? v.staff;
const sees = (a: Note, v: Viewer) => runs(v) || a.aud === 'all' || a.to.includes(v.uid);
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function announceView(all: Note[], viewer: Viewer, people: Person[]) {
  const staffName = (uid: string) => people.find((p) => p.uid === uid && p.staff)?.name;
  return all.filter((a) => sees(a, viewer)).map((a) => ({
    id: a.id, by: a.byName, text: a.text, when: day(a.at), aud: runs(viewer) ? a.aud : 'all', mail: runs(viewer) && a.mail,
    pin: a.pin, off: a.off, edited: a.edited,
    img: a.img.map((i) => fileUrl(i.key)), files: a.files.map((f) => ({ n: f.n, size: f.size, key: f.key })),
    // The count is for coordinators; a member only needs to know their own.
    seen: a.seen.filter((u) => runs(viewer) || u === viewer.uid).map((u) => `m${num(u)}`),
    com: a.com.map((c) => ({ id: c.id, ...(staffName(c.m) ? { who: staffName(c.m) } : { m: num(c.m), who: undefined }), text: c.text, when: day(c.at) })),
  }));
}

export const announceKeys = (all: Note[], viewer: Viewer) =>
  all.filter((a) => sees(a, viewer)).flatMap((a) => [...a.img, ...a.files].map((f) => f.key));

const own = (v: Viewer, key: string) => [v.uid, v.alt].some((id) => id && key.startsWith(`classroom/${id}/`)) && !key.includes('..');
function files(list: unknown, viewer: Viewer, already: Upload[]): (Upload & { size: number })[] | null {
  const out: (Upload & { size: number })[] = [];
  for (const f of Array.isArray(list) ? list.slice(0, 10) : []) {
    const key = String(f?.key ?? ''), n = String(f?.n ?? 'file').slice(0, 120);
    if (!already.some((a) => a.key === key) && !own(viewer, key)) return null;
    out.push({ n, key, size: Number(f?.size) || 0 });
  }
  return out;
}

type Result = { ok: true; id?: number; note?: Note } | { ok: false; error: string };
const STAFF = ['ann-post', 'ann-edit', 'ann-pin', 'ann-coff', 'ann-del'];

export async function announceOp(db: any, viewer: Viewer, op: any, people: Person[], now = new Date()): Promise<Result> {
  if (STAFF.includes(op.op) && !runs(viewer)) return { ok: false, error: 'Only coordinators can do that.' };
  let result: Result = { ok: true };
  const fail = (error: string, data: Note[]) => { result = { ok: false, error }; return data; };
  const newId = () => now.getTime() * 100 + Math.floor(Math.random() * 100);

  await changeRow(db, KEY, (stored: Note[] | undefined) => {
    const all: Note[] = structuredClone(stored ?? []);
    result = { ok: true };
    if (op.op === 'ann-seen') {
      for (const a of all) if (sees(a, viewer) && !runs(viewer) && !a.seen.includes(viewer.uid)) a.seen.push(viewer.uid);
      return all;
    }
    const a = all.find((x) => x.id === Number(op.id));
    if (op.op === 'ann-post' || op.op === 'ann-edit') {
      if (op.op === 'ann-edit' && !a) return fail('That announcement was deleted.', all);
      const text = cleanHtml(op.text);
      const img = files(op.img, viewer, a?.img ?? []), list = files(op.files, viewer, a?.files ?? []);
      if (!img || !list) return fail('One of those files could not be used. Add it again.', all);
      if (!text.replace(/<[^>]*>|&nbsp;/g, '').trim() && !img.length && !list.length) return fail('Write something first.', all);
      if (a) { Object.assign(a, { text, img, files: list, edited: true }); return all; }
      const aud = op.aud === 'all' || op.aud == null ? 'all' : op.aud;
      const to = aud === 'all' ? [] : people.filter((p) => (Array.isArray(op.to) ? op.to : []).map(Number).includes(num(p.uid))).map((p) => p.uid);
      if (aud !== 'all' && !to.length) return fail('There is nobody in that group.', all);
      const note: Note = { id: newId(), by: viewer.uid, byName: viewer.name, text, at: now.toISOString(), aud, to, img, files: list, pin: false, off: false, edited: false, mail: !!op.mail, seen: [], com: [] };
      result = { ok: true, id: note.id, note };
      return [...all, note];
    }
    if (!a || !sees(a, viewer)) return fail('That announcement was deleted.', all);
    if (op.op === 'ann-del') return all.filter((x) => x !== a);
    if (op.op === 'ann-pin') { const was = a.pin; all.forEach((x) => (x.pin = false)); a.pin = !was; return all; }
    if (op.op === 'ann-coff') { a.off = !a.off; return all; }
    if (op.op === 'ann-comment') {
      if (a.off) return fail('Comments are turned off.', all);
      const text = cleanHtml(op.text);
      if (!text.replace(/<[^>]*>|&nbsp;/g, '').trim()) return fail('Write something first.', all);
      a.com.push({ id: newId(), m: viewer.uid, who: viewer.name, text, at: now.toISOString() });
      return all;
    }
    if (op.op === 'ann-cdel') {
      const c = a.com.find((x) => x.id === Number(op.comment));
      if (!c || (c.m !== viewer.uid && !runs(viewer))) return fail('You can only remove your own comments.', all);
      a.com = a.com.filter((x) => x !== c);
      return all;
    }
    return fail('That did not work.', all);
  });
  return result;
}
