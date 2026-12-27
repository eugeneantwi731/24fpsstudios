import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../../../lib/admin-auth';
import { chatFor, chatKeys } from '../../../../../lib/crew/chat';
import { adminAutos } from '../../../../../lib/crew/chat-room';
import { serveFile } from '../../../../../lib/crew/serve';

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, locals, params }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const key = String(params.key);
  const me = { key: `a:${auth.admin.id}`, manages: auth.admin.role === 'admin', staff: [] };
  // Your own upload, or something shared in a chat you can see.
  if (!key.startsWith(`adminchat/${auth.admin.id}/`) && !chatKeys((await chatFor(auth.supabase, 'admin', me, adminAutos())).convs).includes(key)) return jsonError(404, 'Not found.');
  return serveFile((locals as any).runtime?.env?.PRIVATE, key, request);
};
