import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../../lib/admin-auth';
import { adminAutos, chatCall } from '../../../../lib/crew/chat-room';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const op = await request.json().catch(() => ({}));
  const me = { key: `a:${auth.admin.id}`, manages: auth.admin.role === 'admin', staff: [] };
  const res: any = await chatCall(auth.supabase, (locals as any).runtime?.env, 'admin', me, adminAutos(), op, true);
  const { sent: _s, ...body } = res.ok ? res : { error: res.error };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
};
