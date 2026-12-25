// Ask for access: editors do everyday work freely, and a few actions need an
// admin's yes. The rules live here; the screens only mirror them.

import { isAdmin, type Role } from './permissions';

export const ACTS = ['publish', 'delete', 'decide', 'approve', 'openclose', 'export', 'restore'] as const;
export type Act = (typeof ACTS)[number];
const LABEL: Record<Act, string> = { publish: 'Publish', delete: 'Delete', decide: 'Accept or decline applications', approve: 'Approve member profiles', openclose: 'Open or close forms', export: 'Export answers', restore: 'Restore from Trash' };
const COORDINATOR: Act[] = ['publish', 'decide'];
const DAY = 86_400_000;

export interface Need { act: Act; area: string; item: string }
export interface Request extends Need { id: string; uid: string; key: string; why: string; at: number; state: 'wait' | 'yes' | 'no'; by?: string; done?: number; note?: string; scope?: string; seen?: boolean }
export interface Grant extends Need { id: string; uid: string; key: string; scope: 'once' | 'item' | 'area'; until: number | null; by: string; at: number; used?: number; back?: number; backBy?: string }
export interface Access {
  reqs: Request[]; grants: Grant[];
  perm: Record<string, Partial<Record<Act, boolean>>>;
  coord: string[];
  log: [number, string, string?, boolean?][];
  seenP: Record<string, Partial<Record<Act, boolean>>>;
  prefs: Record<string, { mail?: Partial<Record<Mail, boolean>> }>;
}
export const MAILS = ['apps', 'messages', 'profiles', 'answers', 'access'] as const;
export type Mail = (typeof MAILS)[number];
/** An editor hears about these only once they may act on them. */
export const MAIL_NEEDS: Partial<Record<Mail, Act>> = { apps: 'decide', profiles: 'approve' };
export function wantsMail(access: Access, user: { id: string; role: string }, kind: Mail): boolean {
  const act = MAIL_NEEDS[kind];
  if (act && user.role === 'editor' && !access.perm[user.id]?.[act]) return false;
  return access.prefs[user.id]?.mail?.[kind] === true;
}

export interface Person { id: string; name: string; role: string }
interface Actor { id: string; name: string; role: Role }

export const emptyAccess = (): Access => ({ reqs: [], grants: [], perm: {}, coord: [], log: [], seenP: {}, prefs: {} });
export const withDefaults = (stored: any): Access => ({ ...emptyAccess(), ...(stored ?? {}) });

// The screens shorten long names with "…".
const cut = (t: string) => /(…|\.\.\.)$/.test(t.trim());
const norm = (t: unknown) => String(t ?? '').trim().replace(/(…|\.\.\.)$/, '').replace(/\s+/g, ' ').trim().toLowerCase();
const same = (a: unknown, b: unknown) => {
  const x = norm(a), y = norm(b);
  return !!x && !!y && (x === y || ((cut(String(a)) || x.length > 40) && y.startsWith(x)) || ((cut(String(b)) || y.length > 40) && x.startsWith(y)));
};
const live = (g: Grant, now: number) => !g.used && !g.back && (!g.until || g.until > now);

/** Whether all of this may be done, and the access that is left afterwards. */
export function check(access: Access, user: Actor, needs: Need[], now = Date.now()): { ok: true; access: Access; spent: boolean } | { ok: false; need: Need } {
  if (isAdmin(user.role) || !needs.length) return { ok: true, access, spent: false };
  const grants = access.grants.map((g) => ({ ...g }));
  let spent = false;
  for (const need of needs) {
    if (access.perm[user.id]?.[need.act]) continue;
    const mine = grants.filter((g) => g.uid === user.id && g.act === need.act && live(g, now));
    const grant = mine.find((g) => g.scope === 'area' && g.area === need.area)
      ?? mine.find((g) => g.scope === 'item' && same(g.item, need.item))
      ?? mine.find((g) => g.scope === 'once' && same(g.item, need.item));
    if (!grant) return { ok: false, need };
    if (grant.scope === 'once') { grant.used = now; spent = true; }
  }
  return { ok: true, access: { ...access, grants }, spent };
}

export function setCoordinator(access: Access, uid: string, on: boolean): Access {
  const next = structuredClone(access);
  const was = next.coord.includes(uid);
  if (on === was) return next;
  next.coord = on ? [...next.coord, uid] : next.coord.filter((x) => x !== uid);
  const perm = (next.perm[uid] ??= {});
  for (const act of COORDINATOR) if (on) perm[act] = true; else delete perm[act];
  return next;
}

const clip = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const need = (ok: unknown, why = 'You cannot do that.') => { if (!ok) throw new Error(why); };

/** One change asked for from the screens. Throws when this person may not make it. */
export function applyOp(access: Access, actor: Actor, op: any, people: Person[], now = Date.now()): Access {
  const next = structuredClone(access);
  const boss = isAdmin(actor.role);
  const id = () => `${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  if (op.op === 'ask') {
    need(ACTS.includes(op.act) && clip(op.key, 120), 'That cannot be asked for.');
    if (!next.reqs.some((r) => r.uid === actor.id && r.act === op.act && r.key === op.key && r.state === 'wait')) {
      need(next.reqs.filter((r) => r.uid === actor.id && r.state === 'wait').length < 30, 'You already have many requests waiting.');
      next.reqs.unshift({ id: id(), uid: actor.id, act: op.act, area: clip(op.area, 40), item: clip(op.item, 80), key: clip(op.key, 120), why: clip(op.why, 500), at: now, state: 'wait' });
    }
  } else if (op.op === 'unask') {
    next.reqs = next.reqs.filter((r) => !(r.uid === actor.id && r.act === op.act && r.key === op.key && r.state === 'wait'));
  } else if (op.op === 'decide') {
    need(boss, 'Only an admin can answer requests.');
    const r = next.reqs.find((x) => x.id === op.id && x.state === 'wait');
    need(r, 'That request has already been answered.');
    Object.assign(r!, { state: op.state === 'yes' ? 'yes' : 'no', by: actor.name, done: now });
    if (r!.state === 'no') r!.note = clip(op.note, 500);
    else {
      const scope = ['once', 'item', 'area'].includes(op.scope) ? op.scope : 'once';
      r!.scope = scope;
      const days = Number(op.days);
      next.grants.unshift({ id: id(), uid: r!.uid, act: r!.act, area: r!.area, item: r!.item, key: r!.key, scope, until: scope === 'area' && days > 0 ? now + days * DAY : null, by: actor.name, at: now });
    }
  } else if (op.op === 'takeback') {
    need(boss);
    const g = next.grants.find((x) => x.id === op.id);
    if (g) Object.assign(g, { back: now, backBy: actor.name, until: now - 1 });
  } else if (op.op === 'perm') {
    need(boss, 'Only an admin can change permissions.');
    const editors = people.filter((p) => p.role === 'editor');
    const who = op.who === '*' ? editors : editors.filter((p) => p.name === op.who);
    const acts = op.act === '*' ? [...ACTS] : ACTS.filter((a) => a === op.act);
    need(who.length && acts.length, 'That person is not an editor.');
    for (const p of who) for (const a of acts) { const perm = (next.perm[p.id] ??= {}); if (op.on) perm[a] = true; else delete perm[a]; }
    const whom = op.who === '*' ? 'all editors' : who[0].name.split(' ')[0];
    const what = op.act === '*' ? 'everything' : LABEL[acts[0]].toLowerCase();
    const key = `${op.who}|${op.act}`;
    const last = next.log[0];
    // Switching on and straight back off is nothing to keep.
    if (last && last[2] === key && last[3] !== !!op.on && now - last[0] < 5 * 60_000) next.log.shift();
    else next.log.unshift([now, `${actor.name} ${op.on ? 'turned on' : 'turned off'} ${what} for ${whom}`, key, !!op.on]);
  } else if (op.op === 'seen') {
    if (String(op.id).startsWith('p')) next.seenP[actor.id] = { ...(next.perm[actor.id] ?? {}) };
    else { const r = next.reqs.find((x) => x.id === op.id && x.uid === actor.id); if (r) r.seen = true; }
  } else need(false, 'Unknown action.');
  next.reqs = next.reqs.slice(0, 300);
  next.grants = next.grants.filter((g) => live(g, now) || now - g.at < 90 * DAY).slice(0, 300);
  next.log = next.log.slice(0, 200);
  return next;
}

/** What one person's screens get, with names where the store keeps ids. */
export function accessView(access: Access, user: Actor, people: Person[]) {
  const boss = isAdmin(user.role);
  const name = (uid: string) => (uid === user.id ? user.name : people.find((p) => p.id === uid)?.name ?? 'Someone removed');
  const mine = (x: { uid: string }) => boss || x.uid === user.id;
  const byName = (map: Record<string, any>) => Object.fromEntries(Object.entries(map).filter(([uid]) => (boss || uid === user.id) && (uid === user.id || people.some((p) => p.id === uid))).map(([uid, v]) => [name(uid), v]));
  return {
    reqs: access.reqs.filter(mine).map((r) => ({ ...r, who: name(r.uid) })),
    grants: access.grants.filter(mine).map((g) => ({ ...g, who: name(g.uid) })),
    perm: byName(access.perm),
    coordInit: byName(Object.fromEntries(access.coord.map((uid) => [uid, true]))),
    seenP: byName(access.seenP),
    log: boss ? access.log : [],
  };
}

const AREA: Record<string, string> = { projects: 'Projects', feed: 'Feed', forms: 'Forms', supporters: 'Supporters', bts: 'Behind the scenes', messages: 'Messages', classwork: 'Classroom' };
const LISTED: Record<string, string> = { project: 'projects', post: 'feed', form: 'forms', supporter: 'supporters', photo: 'bts', message: 'messages', classwork: 'classwork' };
// The same name the screen puts above the item.
const title = (x: any) => String((x?.type === 'post' || x?.type === 'notice' ? x.caption : '') || x?.title || x?.subject || x?.name || x?.caption || '');
const idOf = (x: any) => String(x?.id ?? x?.tid ?? `${x?.title}|${x?.img ?? x?.src ?? ''}`);
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/** The locked actions that saving a whole list would carry out. */
export function needsFor(key: string, before: unknown, after: unknown, trash: unknown, now = Date.now()): Need[] {
  const old = list(before), next = list(after);
  const out: Need[] = [];
  if (key === 'trash') {
    const kept = new Set(next.map((e) => e.tid));
    for (const e of old) {
      const expired = now - Date.parse(e.on) > 30 * DAY;
      if (!kept.has(e.tid) && !expired && e.kind !== 'member' && e.kind !== 'application') out.push({ act: 'restore', area: 'Trash', item: title(e.item) });
    }
    return out;
  }
  const area = AREA[key];
  if (!area) return out;
  const nextById = new Map(next.map((x) => [idOf(x), x]));
  const oldById = new Map(old.map((x) => [idOf(x), x]));
  for (const x of old) if (!nextById.has(idOf(x))) out.push({ act: 'delete', area, item: title(x) });
  const restored = new Set(list(trash).filter((e) => LISTED[e.kind] === key).map((e) => idOf(e.item)));
  const today = new Date(now).toISOString().slice(0, 10);
  for (const x of next) {
    const was = oldById.get(idOf(x));
    if (!was && restored.has(idOf(x))) continue;
    const item = title(was ?? x);
    if ((key === 'projects' || key === 'feed') && x.status === 'published' && was?.status !== 'published') out.push({ act: 'publish', area, item });
    const posted = (s: unknown) => s === 'live' || s === 'scheduled' || s === 'closed';
    if (key === 'classwork' && posted(x.state) && !posted(was?.state)) out.push({ act: 'publish', area, item });
    if (key !== 'forms') continue;
    if (!x.built && x.status === 'open' && (!was || was.status === 'draft')) out.push({ act: 'publish', area, item });
    else if (was && was.status !== 'draft') {
      const ranOut = x.status === 'closed' && x.closeOn && x.closeOn < today;
      const joinDates = x.built === 'join' && (x.closeOn !== was.closeOn || x.closedMsg !== was.closedMsg);
      if ((x.status !== was.status && !ranOut) || joinDates) out.push({ act: 'openclose', area, item });
    }
  }
  return out;
}

/** A store row changed safely, trying again if someone else saved at the same moment. */
export async function changeRow(db: any, key: string, change: (data: any) => any): Promise<any> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: row, error } = await db.from('admin_store').select('data, version').eq('key', key).maybeSingle();
    if (error) throw new Error(error.message);
    const data = change(row?.data);
    const next = { key, data, version: (row?.version ?? 0) + 1, updated_at: new Date().toISOString() };
    if (!row) { if (!(await db.from('admin_store').insert(next)).error) return data; continue; }
    const done = await db.from('admin_store').update(next).eq('key', key).eq('version', row.version).select('version');
    if (done.error) throw new Error(done.error.message);
    if (done.data?.length) return data;
  }
  throw new Error('That did not save. Please try again.');
}

export async function readRow(db: any, key: string): Promise<any> {
  const { data, error } = await db.from('admin_store').select('data').eq('key', key).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.data;
}

/** For the other routes: stops an editor without access, and uses up a one-time yes. */
export async function gate(db: any, user: Actor, needs: Need[]): Promise<string | null> {
  if (isAdmin(user.role) || !needs.length) return null;
  const result = check(withDefaults(await readRow(db, 'access')), user, needs);
  if (!result.ok) return `Ask an admin for access to ${result.need.act === 'openclose' ? 'open or close' : LABEL[result.need.act].toLowerCase()}${result.need.item ? ` “${result.need.item}”` : ''}.`;
  if (result.spent) await changeRow(db, 'access', (data) => {
    const again = check(withDefaults(data), user, needs);
    return again.ok ? again.access : withDefaults(data);
  });
  return null;
}
