// What the chat screen needs around the conversations: the app-run groups, who
// is online, who is typing, and the one call both apps make.

import { changeRow, readRow } from '../admin/access';
import { listAccounts } from './accounts';
import { listGroups, num } from './classroom';
import { chatFor, chatVersion, saveChat, type Auto, type Member, type Room } from './chat';
import { readProductions } from './productions';

type Row = Record<string, any>;
interface Person { uid: string; name: string; cat: string; staff?: boolean }
export const chatKey = (p: Person) => (p.staff ? `s:${p.name}` : `m${num(p.uid)}`);

/** Everyone, each saved group, each year and each production department. */
export async function crewAutos(db: any, people: Person[], grads: Record<string, string>, now = new Date()): Promise<Auto[]> {
  const [groups, productions] = await Promise.all([listGroups(db), readProductions(db)]);
  const staff = people.filter((p) => p.staff).map(chatKey);
  const autos: Auto[] = [{ id: 1, name: 'All members', all: true, members: [] }];
  for (const g of groups) autos.push({ id: g.id, name: g.n, auto: true, members: [...staff, ...people.filter((p) => g.uids.includes(p.uid) && !p.staff).map(chatKey)] });
  const yearEnd = now.getUTCMonth() >= 8 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
  for (let level = 1; level <= 4; level++) {
    const members = people.filter((p) => p.cat === 'student' && !p.staff && grads[p.uid]
      && Math.min(4, Math.max(1, 4 - (Number(grads[p.uid].slice(0, 4)) - yearEnd))) === level).map(chatKey);
    if (members.length) autos.push({ id: 8_000_000 + level, name: `Level ${level}00`, auto: true, members: [...staff, ...members] });
  }
  for (const p of productions) for (const d of p.depts) {
    autos.push({
      id: 9000 + d.id, name: `${p.name} · ${d.name}`, members: [...new Set([p.by, d.lead, ...(d.members ?? [])].filter(Boolean))] as string[],
      lead: d.lead, by: p.by, dept: { proj: p.name, name: d.name, pid: p.id, did: d.id },
      closed: p.state === 'closed' ? `${p.name} is closed, so this chat is read-only. A coordinator can reopen the production.` : '',
    });
  }
  return autos;
}

/** Online means seen in the last five minutes, and only for people who let it show. */
export async function presence(db: any, people: Person[], now = new Date()) {
  const accounts = await listAccounts(db);
  const on: Record<string, { on: boolean; last: number }> = {};
  const noReceipts: string[] = [];
  for (const a of accounts) {
    const p = people.find((x) => x.uid === a.memberId || x.uid === a.id);
    if (!p) continue;
    if (a.prefs?.receipts === false) noReceipts.push(chatKey(p));
    if (a.prefs?.presence === false) continue;
    const devices: Row[] = (await readRow(db, `dev:${a.id}`)) ?? [];
    const last = Math.max(0, ...devices.filter((d) => !d.out).map((d) => Date.parse(d.at)));
    if (last) on[chatKey(p)] = { on: now.getTime() - last < 6 * 60_000, last };
  }
  return { on, noReceipts };
}

export const adminAutos = (): Auto[] => [{ id: 1, name: 'Everyone', all: true, members: [] }];

/** Admins have no Crew devices, so the chat itself notes when they were here and what they let show. */
async function adminPresence(db: any, me: Member, prefs: Row | undefined, now = Date.now()) {
  await changeRow(db, `chatme:admin:${me.key}`, (mine: Row | undefined) => ({
    ...mine, seen: now,
    ...(prefs ? { receipts: prefs.receipts !== false, presence: prefs.presence !== false } : {}),
  }));
}
export async function adminOnline(db: any, keys: string[], now = Date.now()) {
  const on: Record<string, { on: boolean; last: number }> = {}, noReceipts: string[] = [], prefs: Record<string, Row> = {};
  for (const key of keys) {
    const mine: Row = (await readRow(db, `chatme:admin:${key}`)) ?? {};
    prefs[key] = { receipts: mine.receipts !== false, presence: mine.presence !== false };
    if (mine.receipts === false) noReceipts.push(key);
    if (mine.presence !== false && mine.seen) on[key] = { on: now - mine.seen < 6 * 60_000, last: mine.seen };
  }
  return { on, noReceipts, prefs };
}

export async function chatCall(db: any, env: any, room: Room, me: Member, autos: Auto[], op: any, canGroup: boolean) {
  const typingKey = `typing:${room}`;
  const typing = async () => {
    const all: Row = JSON.parse((await env?.SESSIONS?.get(typingKey)) ?? '{}');
    return Object.entries(all).filter(([k, v]: [string, any]) => k !== me.key && Date.now() - v.ts < 7000).map(([k, v]: [string, any]) => ({ k, conv: v.conv }));
  };
  if (op.act === 'typing') {
    const all: Row = JSON.parse((await env?.SESSIONS?.get(typingKey)) ?? '{}');
    const live = Object.fromEntries(Object.entries(all).filter(([, v]: [string, any]) => Date.now() - v.ts < 7000));
    await env?.SESSIONS?.put(typingKey, JSON.stringify({ ...live, [me.key]: { conv: Number(op.conv), ts: Date.now() } }), { expirationTtl: 60 });
    return { ok: true as const };
  }
  if (op.act === 'poll' && op.v === await chatVersion(db, room)) return { ok: true as const, same: true, typing: await typing() };
  if (room === 'admin' && (op.act === 'all' || op.act === 'prefs' || Math.random() < 0.1)) await adminPresence(db, me, op.act === 'prefs' ? op : undefined);
  if (op.act === 'prefs') return { ok: true as const };
  let sent: Row[] = [];
  if (op.act === 'save') {
    const res = await saveChat(db, room, me, autos, op, canGroup);
    if (!res.ok) return res;
    sent = res.sent;
    if (Array.isArray(op.arch)) await changeRow(db, `chatme:${room}:${me.key}`, (mine: Row | undefined) => ({ ...mine, arch: op.arch.filter(Number.isFinite) }));
  }
  const view = await chatFor(db, room, me, autos);
  const arch = ((await readRow(db, `chatme:${room}:${me.key}`)) ?? {}).arch ?? [];
  return { ok: true as const, ...view, arch, typing: await typing(), sent };
}
