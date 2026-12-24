import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { saveStore } from '../../../lib/admin/store';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const text = await request.text();
  if (text.length > 8_000_000) return jsonError(413, 'Those pictures are too large to save. Try smaller ones.');
  let body: { key?: string; data?: unknown; version?: number };
  try { body = JSON.parse(text); } catch { return jsonError(400, 'That did not save.'); }
  if (body.key === 'settings' && auth.admin.role === 'editor') return jsonError(403, 'Only admins can change the site details.');
  if (body.key === 'form-answers') return jsonError(400, 'That cannot be saved.');
  if (body.key === 'forms' && auth.admin.role === 'editor') {
    const { data: row } = await auth.supabase.from('admin_store').select('data').eq('key', 'forms').maybeSingle();
    const join = (list: any) => JSON.stringify((Array.isArray(list) ? list : []).filter((f: any) => f?.built === 'join').map((f: any) => [f.status, f.closeOn, f.closedMsg]));
    if (row && join(row.data) !== join(body.data)) return jsonError(403, 'Only admins can open or close applications.');
  }
  const result = await saveStore(auth.supabase, auth.admin.id, String(body.key), body.data, Number(body.version));
  return result.ok ? jsonOk({ version: result.version }) : jsonError(409, result.error);
};
