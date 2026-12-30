import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../lib/admin-auth';
import { changeRow, readRow } from '../../../lib/admin/access';
import { listAccounts } from '../../../lib/crew/accounts';
import { chatKeys, storedConvs, type Room } from '../../../lib/crew/chat';
import { adminAutos, chatKey, crewAutos } from '../../../lib/crew/chat-room';
import { overseerAct, overseerCalls, overseerReport, overseerReports, overseerView } from '../../../lib/crew/overseer';
import { serveFile } from '../../../lib/crew/serve';

export const prerender = false;

const rows = async (query: any): Promise<any[]> => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
};

async function read(db: any, room: Room) {
  const names = new Map<string, string>();
  const photos = new Map<string, string>();
  let autos = adminAutos();
  const [admins, members] = await Promise.all([
    rows(db.from('admin_users').select('id, name, username, email, photo_url')),
    rows(db.from('members').select('id, name, category, email, photo_url')),
  ]);
  let everyone: string[] = admins.map((u: any) => `a:${u.id}`);
  const same = (a: unknown, b: unknown) => !!a && String(a).toLowerCase() === String(b ?? '').toLowerCase();
  // Each admin's own photo, or the one on their Team profile.
  const face = (u: any): string => u.photo_url || members.find((m: any) => same(u.email, m.email) || same(u.name, m.name))?.photo_url || '';
  if (room === 'admin') {
    for (const u of admins) {
      names.set(`a:${u.id}`, u.name || u.username);
      photos.set(`a:${u.id}`, face(u));
    }
  } else {
    const accounts = await listAccounts(db);
    // Someone who can sign in to the admin is filed under their name in Crew.
    const staff = (email: unknown) => admins.some((u: any) => same(u.email, email));
    const people = [
      ...members.map((m: any) => ({ uid: m.id, name: m.name, cat: m.category, staff: staff(m.email) })),
      ...accounts.filter((a) => !a.memberId).map((a) => ({ uid: a.id, name: `${a.first} ${a.last}`.trim(), cat: a.cat, staff: staff(a.email) })),
    ];
    for (const p of people) names.set(chatKey(p), p.name);
    for (const m of members) photos.set(chatKey({ uid: m.id, name: m.name, cat: m.category, staff: staff(m.email) }), m.photo_url || '');
    // Staff write under their name.
    for (const u of admins) photos.set(`s:${u.name || u.username}`, face(u));
    everyone = people.map(chatKey);
    autos = await crewAutos(db, people, (await readRow(db, 'grad')) ?? {});
  }
  // Staff are filed under their name already.
  const nameOf = (key: string) => names.get(key) ?? (key.startsWith('s:') ? key.slice(2) : 'Someone who has left');
  const stored = await storedConvs(db, room);
  const log: any[] = (await readRow(db, `chatlog:${room}`)) ?? [];
  const ctl: any = (await readRow(db, `chatctl:${room}`)) ?? {};
  const reports: any[] = ctl.reports ?? [], off: string[] = ctl.off ?? [];
  const photoOf = (key: string) => photos.get(key) ?? '';
  const calls: any[] = (await readRow(db, `calllog:${room}`)) ?? [];
  // What each person has taken off their own screens.
  const mine = `chatme:${room}:`;
  const own: Record<string, any> = Object.fromEntries((await rows(db.from('admin_store').select('key, data'))).filter((r: any) => String(r.key).startsWith(mine)).map((r: any) => [r.key.slice(mine.length), r.data]));
  return { stored, autos, log, nameOf, reports, off, photoOf, own, everyone, calls };
}

/** Who the Super admin is in each chat: Crew files staff under their name, the admin chat under their account. */
const actorIn = async (db: any, id: string, room: Room) => {
  const [me] = await rows(db.from('admin_users').select('id, name, username').eq('id', id));
  const name = me?.name || me?.username || 'The Super admin';
  return { key: room === 'crew' ? `s:${name}` : `a:${id}`, name };
};

const mainAdmin = async (cookies: any, locals: any) => {
  const auth = await requireRole({ cookies, locals }, ['admin']);
  if (!auth.ok) return { no: jsonError(auth.status, auth.error) };
  if (auth.admin.role !== 'main_admin') return { no: jsonError(403, 'Only the Super admin can open the Overseer.') };
  return { auth };
};

/** Off until the main admin turns it on in Settings. Chats are kept either way. */
const isOn = async (db: any): Promise<boolean> => (await readRow(db, 'overseer'))?.on === true;
const OFF = 'The Overseer is turned off in Settings.';
const ok = () => new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const { auth, no } = await mainAdmin(cookies, locals);
  if (!auth) return no;
  const db = auth.supabase;
  const op: any = await request.json().catch(() => null);
  if (!op) return jsonError(400, 'That did not work.');
  if (op.act === 'on' || op.act === 'off') {
    await changeRow(db, 'overseer', () => ({ on: op.act === 'on' }));
    return ok();
  }
  if (!await isOn(db)) return jsonError(403, OFF);
  const room: Room = op.room === 'admin' ? 'admin' : 'crew';
  const { autos } = await read(db, room);
  const actor = await actorIn(db, auth.admin.id, room), autoIds = autos.map((a) => a.id);
  const done = op.act === 'report'
    ? await overseerReport(db, room, { report: op.report, do: op.do }, actor, autoIds)
    : await overseerAct(db, room, { act: op.act, conv: op.conv, msg: op.msg, version: op.version, person: typeof op.person === 'string' ? op.person : undefined }, actor, autoIds);
  return done.ok ? ok() : jsonError(400, done.error);
};

export const GET: APIRoute = async ({ request, cookies, locals, url }) => {
  const { auth, no } = await mainAdmin(cookies, locals);
  if (!auth) return no;
  const db = auth.supabase;
  if (!await isOn(db)) return jsonError(403, OFF);

  const file = url.searchParams.get('file');
  if (file) {
    const { stored, log } = await read(db, url.searchParams.get('room') === 'admin' ? 'admin' : 'crew');
    const logged = log.map((x) => ({ msgs: [{ files: x.files ?? [] }] }));
    if (!chatKeys([...stored, ...logged]).includes(file)) return jsonError(404, 'Not found.');
    return serveFile((locals as any).runtime?.env?.PRIVATE, file, request);
  }

  const convs = [], told = [], made = [];
  for (const room of ['crew', 'admin'] as const) {
    const { stored, autos, log, nameOf, reports, off, photoOf, own, everyone, calls } = await read(db, room);
    made.push(...overseerCalls(calls, nameOf, room, photoOf));
    const seen = overseerView(stored, autos, log, nameOf, room, reports, photoOf, own, everyone);
    convs.push(...seen);
    told.push(...overseerReports(reports, off, seen, nameOf, room));
  }
  return new Response(JSON.stringify({ convs: convs.sort((a, b) => b.last - a.last), reports: told.sort((a, b) => b.ts - a.ts), calls: made.sort((a, b) => b.at - a.at) }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
