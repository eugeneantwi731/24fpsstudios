import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../lib/admin-auth';
import { callOp } from '../../../lib/crew/calls';
import { allConvs } from '../../../lib/crew/chat';
import { adminAutos } from '../../../lib/crew/chat-room';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const op = await request.json().catch(() => ({}));
  const find = async (conv: number) => (await allConvs(auth.supabase, 'admin', adminAutos())).find((c) => c.id === conv);
  const res: any = await callOp(auth.supabase, (locals as any).runtime?.env, 'admin', `a:${auth.admin.id}`, op, { name: auth.admin.name || 'Admin', find });
  const { notify: _n, ...body } = res.ok ? res : { error: res.error };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
};
