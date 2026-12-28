import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../../lib/admin-auth';
import { readRow } from '../../../../lib/admin/access';
import { listAccounts } from '../../../../lib/crew/accounts';
import { allConvs, chatKeys, type Room } from '../../../../lib/crew/chat';
import { adminAutos, chatKey, crewAutos } from '../../../../lib/crew/chat-room';
import { reviewView } from '../../../../lib/crew/chat-review';
import { num } from '../../../../lib/crew/classroom';
import { serveFile } from '../../../../lib/crew/serve';

export const prerender = false;

const rows = async (query: any): Promise<any[]> => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
};

export const GET: APIRoute = async ({ request, cookies, locals, url }) => {
  const auth = await requireRole({ cookies, locals }, ['admin']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  if (auth.admin.role !== 'main_admin') return jsonError(403, 'Only the main admin can review chats.');
  const db = auth.supabase;
  const room: Room = url.searchParams.get('room') === 'admin' ? 'admin' : 'crew';

  const names = new Map<string, string>();
  let autos = adminAutos();
  if (room === 'admin') {
    for (const u of await rows(db.from('admin_users').select('id, name'))) names.set(`a:${u.id}`, u.name);
  } else {
    const [members, accounts] = await Promise.all([rows(db.from('members').select('id, name, category')), listAccounts(db)]);
    const people = [
      ...members.map((m: any) => ({ uid: m.id, name: m.name, cat: m.category })),
      ...accounts.filter((a) => !a.memberId).map((a) => ({ uid: a.id, name: `${a.first} ${a.last}`.trim(), cat: a.cat })),
    ];
    for (const p of people) names.set(chatKey(p), p.name);
    autos = await crewAutos(db, people, (await readRow(db, 'grad')) ?? {});
  }
  // Staff are filed under their name already.
  const nameOf = (key: string) => names.get(key) ?? (key.startsWith('s:') ? key.slice(2) : 'Someone who has left');

  const convs = await allConvs(db, room, autos);
  const log: any[] = (await readRow(db, `chatlog:${room}`)) ?? [];

  const file = url.searchParams.get('file');
  if (file) {
    const logged = log.map((x) => ({ msgs: [{ files: x.files ?? [] }] }));
    if (!chatKeys([...convs, ...logged]).includes(file)) return jsonError(404, 'Not found.');
    return serveFile((locals as any).runtime?.env?.PRIVATE, file, request);
  }

  return new Response(JSON.stringify({ convs: reviewView(convs, log, nameOf, room) }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
