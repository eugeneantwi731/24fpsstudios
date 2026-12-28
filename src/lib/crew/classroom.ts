// Classroom: challenges, what members send in, feedback and discussion.
// Coordinators see everything; a member only ever gets what was sent to them,
// their own work and their own feedback. The screens mirror these rules; this file decides.

export interface Person {
  uid: string; name: string; cat: string; uname?: string; nick?: string; photo?: string; grad?: string;
  lead?: boolean; email?: string; staff?: boolean;
}
/** staff: the teacher tools (coordinators and faculty). co: running the group, coordinators only.
 *  alt: the id they had before their Team profile existed, which their earlier uploads sit under. */
export interface Viewer { uid: string; name: string; staff: boolean; co?: boolean; alt?: string }
export interface Upload { n: string; key: string }
export interface Sub {
  id: number; m: string; at: string; late: boolean; video: (Upload & { mb: number }) | null; files: Upload[];
  link: string; text: string; st: 'new' | 'again' | 'done'; shared?: boolean; fb: { who: string; text: string; at: string; member?: boolean }[];
}
export interface Msg {
  id: number; m?: string; who?: string; text: string; at: string; img: Upload[];
  reacts: Record<string, string[]>; pin?: boolean; gone?: boolean; edited?: boolean; replies?: Msg[];
}
export interface Challenge {
  id: number; title: string; brief: string; files: Upload[]; due: string; dueTime: string; late: 'take' | 'lock';
  who: 'all' | 'pick'; pick: string[]; alumni: boolean; discOff: boolean; state: 'draft' | 'scheduled' | 'live' | 'closed';
  sched?: { date: string; time: string }; posted: string; by: string; top: { mode: string; ban?: Upload };
  ext: Record<string, { due: string; time: string; why: string; by: string }>; exc: Record<string, { why: string; by: string }>;
  reminded: string; subs: Sub[]; disc: Msg[]; seen: Record<string, string>; del?: string;
  /** Feedback on work a member took back, waiting for them to send again. */
  back?: Record<string, Sub['fb']>;
}

export const KEEP_DELETED_DAYS = 30;
export const EMOJI = ['👍', '❤️', '😂', '🔥', '👏', '🙌', '😮'];
const DAY = 86_400_000;

/** The screens identify people by number; this one never changes for a person. */
export const num = (uid: string) => parseInt(uid.replace(/-/g, '').slice(0, 12), 16);
const uidOf = (n: unknown, people: Person[]) => people.find((p) => num(p.uid) === Number(n))?.uid;

const esc = (t: string) => t.replace(/&(?!(#\d+|#x[\da-f]+|[a-z]+);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ALLOWED = new Set(['p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'code', 'blockquote', 'h3', 'h4', 'ul', 'ol', 'li', 'a', 'span', 'div']);

/** Text people type is shown to other people, so only plain formatting survives. */
export function cleanHtml(html: unknown): string {
  const src = String(html ?? '').slice(0, 20_000).replace(/<(script|style)\b[\s\S]*?(<\/\1\s*>|$)/gi, '');
  return src.split(/(<[^<>]*>)/).map((part, i) => {
    if (i % 2 === 0) return esc(part);
    const tag = /^<\s*(\/?)\s*([a-z0-9]+)/i.exec(part);
    const name = tag?.[2].toLowerCase() ?? '';
    if (!tag || !ALLOWED.has(name)) return '';
    if (tag[1]) return `</${name}>`;
    if (name === 'a') {
      const href = /\shref\s*=\s*"((?:https?:\/\/|mailto:)[^"<>]*)"/i.exec(part)?.[1];
      return href ? `<a href="${href}" target="_blank" rel="noopener">` : '<a>';
    }
    if (name === 'span') {
      const at = /\sdata-at\s*=\s*"([^"<>&]{1,60})"/i.exec(part)?.[1];
      // Only the sizes the editor's own buttons give.
      const size = /\sstyle\s*=\s*"[^"<>]*?(?<![-\w])font-size:\s*(13|15|18|22|28)px/i.exec(part)?.[1];
      return at ? `<span class="cw-at" data-at="${at}">` : size ? `<span style="font-size:${size}px">` : '<span>';
    }
    return `<${name}>`;
  }).join('');
}
const hasText = (html: string) => html.replace(/<[^>]*>|&nbsp;/g, '').trim().length > 0;

const at = (date: string, time: string) => {
  const t = /(\d+):(\d+) (AM|PM)/.exec(time || '11:59 PM');
  if (!date || !t) return null;
  const hour = (Number(t[1]) % 12) + (t[3] === 'PM' ? 12 : 0);
  // Ghana keeps GMT all year, so the deadline is read as UTC.
  const d = new Date(`${date}T${String(hour).padStart(2, '0')}:${t[2]}:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};
const dueFor = (c: Challenge, uid: string) => (c.ext[uid] ? at(c.ext[uid].due, c.ext[uid].time) : at(c.due, c.dueTime));
const lateFor = (c: Challenge, uid: string, now: Date) => { const d = dueFor(c, uid); return !!d && d < now; };

/** A scheduled challenge goes out when its time comes, with nothing to run. */
export function current(c: Challenge, now: Date): Challenge {
  const out = c.state === 'scheduled' && c.sched ? at(c.sched.date, c.sched.time) : null;
  return out && out <= now ? { ...c, state: 'live', posted: c.posted || day(out), sched: undefined } : c;
}

export function recipients(c: Challenge, people: Person[]): Person[] {
  if (c.who === 'pick') return people.filter((p) => c.pick.includes(p.uid));
  return people.filter((p) => p.cat === 'student' || (c.alumni && p.cat === 'alumni' && !p.lead));
}
const sentTo = (c: Challenge, uid: string, people: Person[]) =>
  !c.del && (c.state === 'live' || c.state === 'closed') && recipients(c, people).some((p) => p.uid === uid);

const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
function when(iso: string, now: Date): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  const days = Math.floor(now.getTime() / DAY) - Math.floor(d.getTime() / DAY);
  return days === 0 ? `Today, ${time}` : days === 1 ? `Yesterday, ${time}` : `${day(d)}, ${time}`;
}

const names = (files: Upload[]) => files.map((f) => f.n);
const keys = (files: Upload[]) => Object.fromEntries(files.map((f) => [f.n, f.key]));
export const fileUrl = (key: string) => `/api/crew/file/${key.split('/').map(encodeURIComponent).join('/')}`;

/** One challenge as this person's screen holds it. */
function shape(c: Challenge, viewer: Viewer, people: Person[], now: Date) {
  // Coordinators are shown by name, as the screen does for staff.
  const staffName = (uid?: string) => people.find((p) => p.uid === uid && p.staff)?.name;
  const who = (k: string) => (staffName(k) ? `s:${staffName(k)}` : num(k));
  const msg = (x: Msg): any => {
    const unread = !x.gone && x.m !== viewer.uid && x.at > (c.seen[viewer.uid] ?? '');
    return {
      id: x.id, ...(x.m && !staffName(x.m) ? { m: num(x.m) } : { who: staffName(x.m) ?? x.who }), text: x.text, when: when(x.at, now),
      img: x.img.map((i) => ({ n: i.n, src: fileUrl(i.key), key: i.key })),
      reacts: Object.fromEntries(Object.entries(x.reacts).map(([e, a]) => [e, a.map(who)])),
      pin: !!x.pin, gone: !!x.gone, edited: !!x.edited,
      ...(viewer.staff ? { unread } : { mNew: unread }),
      replies: (x.replies ?? []).map(msg),
    };
  };
  const one = <T>(map: Record<string, T>) => Object.fromEntries(Object.entries(map)
    .filter(([uid]) => viewer.staff || uid === viewer.uid).map(([uid, v]) => [num(uid), v]));
  const mine = viewer.staff ? c.subs : c.subs.filter((s) => s.m === viewer.uid);
  return {
    id: c.id, kind: 'challenge', title: c.title, brief: c.brief, files: names(c.files), fk: keys(c.files),
    due: c.due, dueTime: c.dueTime, late: c.late, who: c.who,
    pick: viewer.staff ? c.pick.map(num) : c.who === 'pick' ? [num(viewer.uid)] : [],
    alumni: c.alumni, discOff: c.discOff, state: c.state, ...(c.sched && viewer.staff ? { sched: c.sched } : {}),
    posted: c.posted, by: c.by, top: { mode: c.top.mode, ...(c.top.ban ? { ban: fileUrl(c.top.ban.key), banKey: c.top.ban.key } : {}) },
    ext: one(c.ext), exc: one(c.exc), reminded: viewer.staff && c.reminded ? day(new Date(c.reminded)) : '',
    subs: mine.map((s) => ({
      id: s.id, m: num(s.m), when: when(s.at, now), late: s.late, extd: !!c.ext[s.m],
      video: s.video ? { n: s.video.n, mb: s.video.mb, len: '' } : null, files: names(s.files),
      fk: keys([...s.files, ...(s.video ? [s.video] : [])]), ...(viewer.staff && s.shared ? { sh: true } : {}), link: s.link, open: true, text: s.text, st: s.st,
      fb: s.fb.map((f) => [f.who, f.text, when(f.at, now), !!f.member]),
    })),
    disc: c.disc.map(msg),
  };
}

export function view(all: Challenge[], viewer: Viewer, people: Person[], now = new Date()) {
  const list = all.map((c) => current(c, now)).sort((a, b) => b.id - a.id);
  const visible = viewer.staff ? list.filter((c) => !c.del) : list.filter((c) => sentTo(c, viewer.uid, people));
  return {
    CW: visible.map((c) => shape(c, viewer, people, now)),
    CW_DEL: viewer.staff ? list.filter((c) => c.del).map((c) => ({ c: shape(c, viewer, people, now), on: c.del!.slice(0, 10) })) : [],
  };
}

const prefix = (uid: string) => `classroom/${uid}/`;
const own = (viewer: Viewer, key: string) => key.startsWith(prefix(viewer.uid)) || (!!viewer.alt && key.startsWith(prefix(viewer.alt)));

export function canOpen(all: Challenge[], viewer: Viewer, key: string, people: Person[], now = new Date()): boolean {
  if (!key.startsWith('classroom/') || key.includes('..')) return false;
  if (viewer.staff || own(viewer, key)) return true;
  return all.map((c) => current(c, now)).filter((c) => sentTo(c, viewer.uid, people)).some((c) => {
    const shared = [...c.files, ...(c.top.ban ? [c.top.ban] : []), ...c.disc.flatMap((d) => [...d.img, ...(d.replies ?? []).flatMap((r) => r.img)])];
    return shared.some((f) => f.key === key);
  });
}

type Result = { ok: true; c: Challenge } | { ok: false; error: string };
const no = (error: string): Result => ({ ok: false, error });
const text = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);
// Never the same twice: two saves in the same millisecond still get different ids.
let lastId = 0;
const newId = (now: Date) => (lastId = Math.max(lastId + 1, now.getTime() * 100 + Math.floor(Math.random() * 100)));
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^(1[0-2]|[1-9]):[0-5]\d (AM|PM)$/;

/** Files named by a request: each must already be on the item, or be the sender's own upload. */
function files(list: unknown, viewer: Viewer, already: Upload[]): Upload[] | null {
  const out: Upload[] = [];
  for (const f of Array.isArray(list) ? list.slice(0, 20) : []) {
    const n = text(f?.n, 120), key = String(f?.key ?? '');
    const known = already.some((a) => a.key === key);
    if (!n || (!known && !(own(viewer, key) && !key.includes('..')))) return null;
    out.push({ n, key });
  }
  return out;
}

const STAFF_OPS = ['save', 'state', 'delete', 'restore', 'ext', 'exc', 'extClear', 'feedback', 'remind', 'pin'];

export function apply(before: Challenge | null, viewer: Viewer, op: any, people: Person[], now = new Date()): Result {
  const name = String(op?.op ?? '');
  if (STAFF_OPS.includes(name) && !viewer.staff) return no('Only coordinators can do that.');
  if (name === 'save') return save(before, viewer, op.c ?? {}, people, now);
  if (!before) return no('That challenge is no longer there.');
  const c: Challenge = structuredClone(current(before, now));
  const done = (): Result => ({ ok: true, c });

  if (name === 'restore') { delete c.del; return done(); }
  if (!viewer.staff && !sentTo(c, viewer.uid, people)) return no('That challenge is no longer there.');
  if (c.del) return no('That challenge was deleted.');

  if (name === 'read') { c.seen[viewer.uid] = now.toISOString(); return done(); }
  if (name === 'delete') { c.del = now.toISOString(); return done(); }
  if (name === 'state') {
    if (!['draft', 'live', 'closed'].includes(op.state)) return no('That did not work.');
    c.state = op.state;
    if (op.state === 'live') c.posted ||= day(now);
    delete c.sched;
    return done();
  }
  if (name === 'remind') { c.reminded = now.toISOString(); return done(); }
  if (name === 'ext' || name === 'exc' || name === 'extClear') {
    const who = uidOf(op.who, people);
    if (!who) return no('That person is no longer there.');
    delete c.ext[who]; delete c.exc[who];
    if (name === 'ext') {
      const due = DATE.test(op.due) ? op.due : c.due;
      c.ext[who] = { due, time: TIME.test(op.time) ? op.time : c.dueTime, why: text(op.why, 300), by: viewer.name };
    }
    if (name === 'exc') {
      if (!text(op.why)) return no('Say why, so it is clear later.');
      c.exc[who] = { why: text(op.why, 300), by: viewer.name };
    }
    return done();
  }
  if (name === 'feedback') {
    const sub = c.subs.find((s) => s.id === Number(op.sub));
    if (!sub) return no('That work was taken back.');
    const words = text(op.text);
    const st = ['new', 'again', 'done'].includes(op.st) ? op.st : sub.st === 'new' ? 'done' : sub.st;
    if (!words && !op.st) return no('Write the feedback first.');
    if (words) sub.fb.push({ who: viewer.name, text: words, at: now.toISOString() });
    sub.st = st;
    return done();
  }

  if (name === 'send') {
    const old = c.subs.find((s) => s.m === viewer.uid);
    if (c.state !== 'live') return no('This challenge is closed.');
    if (!recipients(c, people).some((p) => p.uid === viewer.uid)) return no('This challenge was not sent to you.');
    if (c.exc[viewer.uid]) return no('You are excused from this one.');
    const late = lateFor(c, viewer.uid, now);
    if (late && c.late === 'lock') return no('This challenge locked at the deadline.');
    const kept = old ? [...old.files, ...(old.video ? [old.video] : [])] : [];
    const list = files(op.files, viewer, kept);
    if (!list) return no('One of those files could not be used. Add it again.');
    const link = text(op.link, 500);
    if (link && !/^https:\/\/[^\s"<>]+$/i.test(link)) return no('The link needs to start with https://');
    if (!list.length && !link) return no('Add your work or a link first.');
    const video = list.find((f) => /\.(mp4|mov|webm)$/i.test(f.n));
    const size = Number((op.files ?? []).find((f: any) => f?.key === video?.key)?.size) || 0;
    const sub: Sub = {
      id: old?.id ?? newId(now), m: viewer.uid, at: now.toISOString(), late,
      video: video ? { ...video, mb: Math.max(1, Math.round(size / 1048576)) || old?.video?.mb || 1 } : null,
      files: list.filter((f) => f !== video), link, text: text(op.note), st: 'new', fb: old?.fb ?? c.back?.[viewer.uid] ?? [],
    };
    c.subs = [...c.subs.filter((s) => s !== old), sub];
    return done();
  }
  if (name === 'takeback') {
    const old = c.subs.find((s) => s.m === viewer.uid);
    if (!old || old.st !== 'new' || c.state !== 'live') return no('It has already been checked.');
    c.subs = c.subs.filter((s) => s !== old);
    if (old.fb.length) (c.back ??= {})[viewer.uid] = old.fb;
    return done();
  }
  if (name === 'reply') {
    const sub = c.subs.find((s) => s.m === viewer.uid);
    if (!sub || !text(op.text)) return no('Write your reply first.');
    sub.fb.push({ who: viewer.name, text: text(op.text), at: now.toISOString(), member: true });
    return done();
  }

  // Discussion.
  const find = (id: unknown): { x?: Msg; p?: Msg } => {
    for (const d of c.disc) {
      if (d.id === Number(id)) return { x: d };
      const r = d.replies?.find((y) => y.id === Number(id));
      if (r) return { x: r, p: d };
    }
    return {};
  };
  if (c.discOff && !['unpost', 'pin'].includes(name)) return no('The discussion is turned off.');
  if (name === 'post') {
    const words = cleanHtml(op.text);
    const img = files(op.img, viewer, []);
    if (!img || (!hasText(words) && !img.length)) return no('Write something first.');
    const msg: Msg = { id: newId(now), m: viewer.uid, text: words, at: now.toISOString(), img: img.slice(0, 4), reacts: {} };
    if (op.to) {
      const { x, p } = find(op.to);
      const top = p ?? x;
      if (!top) return no('That message was removed.');
      (top.replies ??= []).push(msg);
    } else c.disc.push({ ...msg, replies: [] });
    c.seen[viewer.uid] = now.toISOString();
    return done();
  }
  const { x, p } = find(op.msg);
  if (!x || x.gone) return no('That message was removed.');
  if (name === 'react') {
    if (!EMOJI.includes(op.emoji)) return no('That did not work.');
    const list = x.reacts[op.emoji] ?? [];
    x.reacts[op.emoji] = list.includes(viewer.uid) ? list.filter((u) => u !== viewer.uid) : [...list, viewer.uid];
    return done();
  }
  if (name === 'pin') { x.pin = !x.pin; return done(); }
  if (name === 'edit') {
    if (x.m !== viewer.uid) return no('You can only change your own messages.');
    const words = cleanHtml(op.text);
    const img = files(op.img, viewer, x.img);
    if (!img || (!hasText(words) && !img.length)) return no('Write something first.');
    Object.assign(x, { text: words, img, edited: true });
    return done();
  }
  if (name === 'unpost') {
    if (x.m !== viewer.uid && !viewer.staff) return no('You can only remove your own messages.');
    if (p) p.replies = p.replies!.filter((r) => r !== x);
    else if (x.replies?.length) Object.assign(x, { gone: true, text: '', img: [], reacts: {}, pin: false });
    else c.disc = c.disc.filter((d) => d !== x);
    if (p && !p.replies!.length && p.gone) c.disc = c.disc.filter((d) => d !== p);
    return done();
  }
  return no('That did not work.');
}

function save(before: Challenge | null, viewer: Viewer, input: any, people: Person[], now: Date): Result {
  const title = text(input.title, 140), brief = cleanHtml(input.brief);
  if (!title) return no('Give it a title.');
  if (!hasText(brief)) return no('Write the brief.');
  const list = files(input.files, viewer, before?.files ?? []);
  if (!list) return no('One of those files could not be used. Add it again.');
  const pick = [...new Set((Array.isArray(input.pick) ? input.pick : []).map((n: unknown) => uidOf(n, people)).filter(Boolean))] as string[];
  const who = input.who === 'pick' ? 'pick' : 'all';
  if (who === 'pick' && !pick.length) return no('Pick at least one member.');
  const state = ['draft', 'scheduled', 'live', 'closed'].includes(input.state) ? input.state : before?.state ?? 'draft';
  const sched = state === 'scheduled' && DATE.test(input.sched?.date) && TIME.test(input.sched?.time) ? { date: input.sched.date, time: input.sched.time } : undefined;
  if (state === 'scheduled' && !sched) return no('Pick the day it goes out.');
  const mode = ['auto', 'banner', 'none'].includes(input.top?.mode) ? input.top.mode : 'auto';
  let ban = before?.top.ban;
  if (input.top?.banKey && input.top.banKey !== ban?.key) {
    const next = files([{ n: 'banner', key: input.top.banKey }], viewer, []);
    if (!next) return no('That banner could not be used. Add it again.');
    ban = next[0];
  }
  return {
    ok: true,
    c: {
      id: before?.id ?? newId(now), title, brief, files: list,
      due: DATE.test(input.due) ? input.due : '', dueTime: TIME.test(input.dueTime) ? input.dueTime : '11:59 PM',
      late: input.late === 'lock' ? 'lock' : 'take', who, pick, alumni: !!input.alumni, discOff: !!input.discOff,
      state, sched, posted: before?.posted || (state === 'live' ? day(now) : ''), by: before?.by ?? viewer.name,
      top: { mode, ...(ban ? { ban } : {}) }, ext: before?.ext ?? {}, exc: before?.exc ?? {},
      reminded: before?.reminded ?? '', subs: before?.subs ?? [], disc: before?.disc ?? [], seen: before?.seen ?? {}, back: before?.back,
    },
  };
}

// ---- storage: one admin_store row per challenge ----

const KEY = 'class:';

export async function listClasses(db: any, now = new Date()): Promise<Challenge[]> {
  const { data, error } = await db.from('admin_store').select('key, data');
  if (error) throw new Error(error.message);
  const all: Challenge[] = (data ?? []).filter((r: any) => String(r.key).startsWith(KEY)).map((r: any) => r.data as Challenge);
  const gone = all.filter((c) => c.del && now.getTime() - Date.parse(c.del) > KEEP_DELETED_DAYS * DAY);
  for (const c of gone) await db.from('admin_store').delete().eq('key', KEY + c.id);
  return all.filter((c) => !gone.includes(c));
}

/** Applies one action, starting again if someone else saved that challenge in between. */
export async function runOp(db: any, viewer: Viewer, op: any, people: Person[], now = new Date()): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    let row: { data: Challenge; version: number } | null = null;
    if (op?.id) {
      const found = await db.from('admin_store').select('data, version').eq('key', KEY + Number(op.id)).maybeSingle();
      if (found.error) throw new Error(found.error.message);
      row = found.data;
      if (!row) return { ok: false, error: 'That challenge is no longer there.' };
    }
    const result = apply(row?.data ?? null, viewer, op, people, now);
    if (!result.ok) return result;
    const next = { key: KEY + result.c.id, data: result.c, version: (row?.version ?? 0) + 1, updated_at: now.toISOString() };
    if (!row) {
      const made = await db.from('admin_store').insert(next);
      if (made.error) throw new Error(made.error.message);
      return { ok: true, id: result.c.id };
    }
    const wrote = await db.from('admin_store').update(next).eq('key', next.key).eq('version', row.version).select('key');
    if (wrote.error) throw new Error(wrote.error.message);
    if (wrote.data?.length) return { ok: true, id: result.c.id };
  }
  return { ok: false, error: 'Lots of people are saving at once. Try again.' };
}

// ---- saved groups, for picking several members at once ----

export interface Group { id: number; n: string; uids: string[] }

export async function listGroups(db: any): Promise<Group[]> {
  const { data, error } = await db.from('admin_store').select('data').eq('key', 'classgroups').maybeSingle();
  if (error) throw new Error(error.message);
  return data?.data ?? [];
}

export async function saveGroup(db: any, viewer: Viewer, op: any, people: Person[], now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!viewer.staff) return { ok: false, error: 'Only coordinators can do that.' };
  const n = text(op.n, 60);
  const uids = (Array.isArray(op.ids) ? op.ids : []).map((i: unknown) => uidOf(i, people)).filter(Boolean) as string[];
  if (!n || !uids.length) return { ok: false, error: 'Give the group a name and pick its members.' };
  const all = [...(await listGroups(db)), { id: newId(now), n, uids }];
  const have = await db.from('admin_store').select('version').eq('key', 'classgroups').maybeSingle();
  const row = { key: 'classgroups', data: all, version: (have.data?.version ?? 0) + 1, updated_at: now.toISOString() };
  const wrote = have.data ? await db.from('admin_store').update(row).eq('key', row.key) : await db.from('admin_store').insert(row);
  if (wrote.error) throw new Error(wrote.error.message);
  return { ok: true };
}
