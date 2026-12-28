// Crew chat and Admin chat. Each conversation is one stored row. A screen sends
// what it had and what it has now, and only the changes this person may make are kept.

import { changeRow, readRow } from '../admin/access';
import { cleanHtml } from './classroom';
import { merge } from './sync';

export type Room = 'crew' | 'admin';
export interface Member { key: string; manages: boolean; staff: string[] }
type Row = Record<string, any>;
/** A group the app looks after: everyone, a saved group, a year, a department. */
export type Auto = { id: number; name: string; all?: boolean; auto?: boolean; members: string[]; lead?: string; by?: string; dept?: Row; closed?: string };

const prefix = (room: Room) => `chat:${room}:`;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Every chat row ever stored, deleted ones included. */
export async function storedConvs(db: any, room: Room): Promise<Row[]> {
  const { data, error } = await db.from('admin_store').select('key, data');
  if (error) throw new Error(error.message);
  return (data ?? []).filter((r: any) => String(r.key).startsWith(prefix(room))).map((r: any) => r.data as Row);
}
const control = async (db: any, room: Room) => ({ off: [] as string[], reports: [] as Row[], ...((await readRow(db, `chatctl:${room}`)) ?? {}) });
export const chatVersion = async (db: any, room: Room): Promise<number> => (await readRow(db, `chatv:${room}`)) ?? 0;
export const bump = (db: any, room: Room) => changeRow(db, `chatv:${room}`, (v: number | undefined) => (v ?? 0) + 1);

export async function allConvs(db: any, room: Room, autos: Auto[]): Promise<Row[]> {
  const stored = await storedConvs(db, room);
  const byId = new Map(stored.filter((c) => !c.deleted).map((c) => [c.id, c]));
  for (const a of autos) {
    const have = byId.get(a.id);
    // Who is in an app-run group comes from the app, never from what was stored.
    byId.set(a.id, { kind: 'group', msgs: [], ts: 0, ...have, ...a });
  }
  // An app-run group whose reason has gone keeps its messages but has nobody in it.
  return [...byId.values()].filter((c) => !c.appRun || autos.some((a) => a.id === c.id));
}

const inIt = (c: Row, key: string) => (c.kind === 'group' && c.all) || (c.members ?? []).includes(key);

export async function chatFor(db: any, room: Room, me: Member, autos: Auto[]) {
  const ctl = await control(db, room);
  const convs = await allConvs(db, room, autos);
  const reports = me.manages
    ? ctl.reports.filter((r: Row) => convs.find((c) => c.id === r.conv)?.msgs.find((m: Row) => m.id === r.msg)?.from !== me.key)
    : [];
  // A coordinator opens a one-to-one chat they are not in only when it was reported.
  const seen = convs.filter((c) => inIt(c, me.key) || reports.some((r: Row) => r.conv === c.id));
  const mine = (await readRow(db, `chatme:${room}:${me.key}`)) ?? {};
  return { convs: seen.sort((a, b) => a.id - b.id), reports, off: me.manages ? ctl.off : ctl.off.filter((k: string) => k === me.key), blocked: (mine.blocked ?? []) as string[], dels: me.manages ? (((await readRow(db, `chatlog:${room}`)) ?? []) as Row[]).slice(-1000).map(({ full: _f, ...x }) => x) : [], v: await chatVersion(db, room) };
}

/** The whole message, kept so the Overseer can put it back. Unsaved pictures are too big to keep twice. */
export const keepWhole = (m: Row): Row => ({ ...m, img: (m.img ?? []).filter((g: Row) => !String(g.src ?? '').startsWith('data:')) });

/** What was deleted or rewritten, as it was. */
function removed(before: Row, after: Row | undefined, by: string, at: number): Row[] {
  const now = new Map<number, Row>((after?.msgs ?? []).map((m: Row) => [m.id, m]));
  const where = before.kind === 'dm' ? 'a one-to-one chat' : String(before.name ?? 'a group');
  const out: Row[] = [];
  for (const m of (before.msgs ?? []) as Row[]) {
    if (m.gone || m.sys) continue;
    const next = now.get(m.id);
    const what = !next || next.gone ? 'deleted' : next.text !== m.text ? 'edited' : '';
    if (!what) continue;
    const files = [...(m.img ?? []).map((g: Row) => ({ n: g.n, url: g.src })), ...(m.files ?? []).map((f: Row) => ({ n: f.n, url: f.url }))]
      .map((f) => ({ n: f.n, url: String(f.url ?? '').startsWith('data:') ? '' : f.url }));
    out.push({ conv: before.id, where, msg: m.id, from: m.from, by, what, text: m.text ?? '', files, sent: m.ts, at, full: keepWhole(m) });
  }
  return out;
}

/** Why this change to a conversation is not theirs to make, or null. */
function refusal(before: Row | undefined, after: Row, me: Member, canGroup: boolean): string | null {
  if (!before) {
    if (!(after.members ?? []).includes(me.key)) return 'You are not in that chat.';
    if (after.kind === 'dm') { if (after.members.length !== 2) return 'That did not work.'; }
    else if (!canGroup) return 'Only coordinators can start a group.';
    if ((after.msgs ?? []).some((m: Row) => m.from !== me.key)) return 'That did not work.';
    return null;
  }
  if (!inIt(before, me.key)) return 'You are not in that chat.';
  const manager = before.kind === 'group' && (me.manages || before.by === me.key || before.lead === me.key);
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (k === 'msgs' || k === 'ts' || k === 'pins' || k === 'typing' || same(before[k], after[k])) continue;
    // When their own timed mute ends.
    if (k === 'mutedTill') {
      const a: Row = before[k] ?? {}, b: Row = after[k] ?? {};
      if (Object.keys({ ...a, ...b }).some((x) => x !== me.key && a[x] !== b[x])) return 'That did not work.';
      continue;
    }
    // Nobody leaves the chat for everyone.
    if (k === 'left' && before.all) return 'That did not work.';
    if (k === 'muted' || k === 'left') {
      const changed = [...(before[k] ?? []), ...(after[k] ?? [])].filter((x) => !(before[k] ?? []).includes(x) || !(after[k] ?? []).includes(x));
      if (changed.some((x) => x !== me.key)) return 'That did not work.';
      continue;
    }
    if (!manager) return 'Only the people who run this group can change it.';
    // Nobody but a coordinator takes a coordinator out of a group.
    if (k === 'members' && !me.manages && (before.members ?? []).some((x: string) => me.staff.includes(x) && !after.members.includes(x))) return 'A coordinator cannot be removed.';
    if (['kind', 'all', 'auto', 'dept', 'id', 'by', 'appRun'].includes(k)) return 'That did not work.';
  }
  const was = new Map<number, Row>((before.msgs ?? []).map((m: Row) => [m.id, m]));
  const is = new Set((after.msgs ?? []).map((m: Row) => m.id));
  for (const [id, m] of was) if (!is.has(id) && m.from !== me.key) return 'That message is not yours.';
  for (const m of after.msgs ?? []) {
    const old = was.get(m.id);
    if (!old) {
      // The one line the app writes itself: a poll that has closed.
      if (m.sys && m.about && was.get(m.about)?.poll) continue;
      if (m.from !== me.key) return 'That did not work.';
      continue;
    }
    if (same(old, m) || old.from === me.key) { if (old.from !== m.from) return 'That did not work.'; continue; }
    if (manager && m.gone) continue;
    const strip = ({ read: _r, reacts: _e, poll, event, reported: _p, ...rest }: Row) => ({
      ...rest,
      poll: poll && { ...poll, closed: undefined, opts: poll.opts.map((o: Row) => ({ ...o, v: o.v.filter((x: string) => x !== me.key) })) },
      event: event && { ...event, code: undefined, came: (event.came ?? []).filter((x: Row) => x.k !== me.key), going: event.going.filter((x: string) => x !== me.key), no: event.no.filter((x: string) => x !== me.key) },
    });
    const a = strip(old), b = strip(m);
    // The host of an event marks who came.
    if (manager && a.event && b.event) { a.event = { ...a.event, came: [] }; b.event = { ...b.event, came: [] }; }
    if (!same(a, b)) return 'That message is not yours.';
    if (!old.poll?.closed && m.poll?.closed && !manager) return 'That did not work.';
    const reacted = new Set([...Object.keys(old.reacts ?? {}), ...Object.keys(m.reacts ?? {})]);
    for (const emoji of reacted) {
      const x: string[] = old.reacts?.[emoji] ?? [], y: string[] = m.reacts?.[emoji] ?? [];
      if ([...x.filter((k) => !y.includes(k)), ...y.filter((k) => !x.includes(k))].some((k) => k !== me.key)) return 'That did not work.';
    }
  }
  return null;
}

export interface Sent { conv: Row; msgs: Row[] }

export async function saveChat(db: any, room: Room, me: Member, autos: Auto[], op: any, canGroup: boolean, now = new Date()): Promise<{ ok: true; sent: Sent[] } | { ok: false; error: string }> {
  const ctl = await control(db, room);
  const current = await allConvs(db, room, autos);
  const sent: Sent[] = [];
  const base: Row[] = Array.isArray(op.base) ? op.base : [], next: Row[] = Array.isArray(op.next) ? op.next : [];
  if (JSON.stringify(next).length > 900_000) return { ok: false, error: 'That did not work.' };
  const changes: { id: number; before?: Row; was?: Row; after?: Row }[] = [];
  for (const after of next) {
    const was = base.find((c) => c.id === after.id);
    if (was && same(was, after)) continue;
    changes.push({ id: Number(after.id), before: current.find((c) => c.id === after.id), was, after });
  }
  for (const was of base) if (!next.some((c) => c.id === was.id)) changes.push({ id: was.id, before: current.find((c) => c.id === was.id), was });

  // Check every change before writing any of them.
  const writes: { id: number; data: Row }[] = [];
  const gone: Row[] = [];
  for (const { id, before, was, after } of changes) {
    if (!Number.isSafeInteger(id)) return { ok: false, error: 'That did not work.' };
    if (!after) {
      if (!before) continue;
      if (before.kind !== 'group' || before.all || before.auto || before.dept || !(me.manages || before.by === me.key)) return { ok: false, error: 'That group cannot be deleted.' };
      gone.push(...removed(before, undefined, me.key, now.getTime()));
      // The chat is only marked, so the Overseer keeps all of it.
      writes.push({ id, data: { ...before, deleted: { by: me.key, at: now.getTime() } } });
      continue;
    }
    // A screen left open must not write over a deleted chat.
    if (!before && (await readRow(db, prefix(room) + id))?.deleted) continue;
    // A one-to-one chat that was reported is read by coordinators, not written in.
    if (before && !inIt(before, me.key)) continue;
    const merged: Row = before && was ? merge(before, was, after) : after;
    const why = refusal(before, merged, me, canGroup);
    if (why) return { ok: false, error: why };
    const old = new Set((before?.msgs ?? []).map((m: Row) => m.id));
    const fresh = (merged.msgs ?? []).filter((m: Row) => !old.has(m.id));
    if (fresh.length && (ctl.off.includes(me.key) || merged.closed)) return { ok: false, error: merged.closed || 'Chat has been turned off for you.' };
    if (fresh.length && merged.kind === 'dm') {
      const other = merged.members.find((k: string) => k !== me.key);
      const theirs = (await readRow(db, `chatme:${room}:${other}`)) ?? {};
      if ((theirs.blocked ?? []).includes(me.key)) return { ok: false, error: 'You cannot send them messages.' };
    }
    for (const m of merged.msgs ?? []) {
      if (!old.has(m.id)) m.ts = now.getTime();
      if (m.text) m.text = cleanHtml(m.text);
    }
    merged.ts = fresh.length ? now.getTime() : merged.ts;
    // A line in the chat when somebody is added, removed or leaves.
    if (before && merged.kind === 'group' && !merged.all && !autos.some((a) => a.id === id)) {
      const was: string[] = before.members ?? [], is: string[] = merged.members ?? [];
      const added = is.filter((k) => !was.includes(k));
      const out = [...new Set([...was.filter((k) => !is.includes(k)), ...(merged.left ?? []).filter((k: string) => !(before.left ?? []).includes(k))])];
      const lines = [
        ...(added.length ? [{ ev: 'add', who: added }] : []),
        ...(out.length ? [{ ev: out.length === 1 && out[0] === me.key ? 'left' : 'remove', who: out }] : []),
      ];
      lines.forEach((line, i) => merged.msgs.push({ ...line, id: now.getTime() * 10 + i, sys: true, by: me.key, from: me.key, text: 'The people in this group changed', read: [me.key], ts: now.getTime() }));
    }
    delete merged.typing;
    if (autos.some((a) => a.id === id)) merged.appRun = true;
    if (before) gone.push(...removed(before, merged, me.key, now.getTime()));
    writes.push({ id, data: merged });
    if (fresh.length) sent.push({ conv: merged, msgs: fresh });
  }
  if (gone.length) await changeRow(db, `chatlog:${room}`, (log: Row[] | undefined) => [...(log ?? []), ...gone]);
  for (const w of writes) await changeRow(db, prefix(room) + w.id, () => w.data);

  // Their own block list, and (coordinators) reports and who has chat turned off.
  if (Array.isArray(op.blocked)) await changeRow(db, `chatme:${room}:${me.key}`, (mine: Row | undefined) => ({ ...mine, blocked: op.blocked.filter((k: unknown) => typeof k === 'string' && !me.staff.includes(k)) }));
  if (Array.isArray(op.reports) || Array.isArray(op.off)) {
    await changeRow(db, `chatctl:${room}`, (stored: Row | undefined) => {
      const c = { off: [] as string[], reports: [] as Row[], ...(stored ?? {}) };
      for (const r of op.reports ?? []) {
        const have = c.reports.find((x: Row) => x.id === r.id);
        if (!have && r.by === me.key) c.reports.push({ id: r.id, conv: r.conv, msg: r.msg, by: me.key, ts: now.getTime(), note: String(r.note ?? '').slice(0, 500), state: 'open' });
        else if (have && me.manages) have.state = String(r.state);
      }
      if (me.manages && Array.isArray(op.off)) c.off = op.off.filter((k: unknown) => typeof k === 'string' && !me.staff.includes(k as string));
      return c;
    });
  }
  if (writes.length || op.blocked || op.reports || op.off) await bump(db, room);
  return { ok: true, sent };
}

/** Files a person can see in the chats they are sent. */
export const chatKeys = (convs: Row[]): string[] =>
  convs.flatMap((c) => [c.photo, ...(c.msgs ?? []).flatMap((m: Row) => [...(m.img ?? []).map((i: Row) => i.src), ...(m.files ?? []).map((f: Row) => f.url)])])
    .map((u: unknown) => String(u ?? '')).flatMap((u) => { const m = /^\/api\/(?:crew|admin\/chat)\/file\/(.+)$/.exec(u); return m ? [m[1].split('/').map(decodeURIComponent).join('/')] : []; });
