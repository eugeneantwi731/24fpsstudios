import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { gate, needsFor, readRow, withDefaults } from '../../../lib/admin/access';
import { CLASSROOM_KEYS, saveStore } from '../../../lib/admin/store';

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
  if (auth.admin.role === 'editor') {
    // Saving a whole list can delete, publish or close things: each needs the access for it.
    const key = String(body.key);
    const [before, trash, access] = await Promise.all([readRow(auth.supabase, key), readRow(auth.supabase, 'trash'), readRow(auth.supabase, 'access')]);
    if (!withDefaults(access as any).coord.includes(auth.admin.id)) {
      if (CLASSROOM_KEYS.includes(key)) return jsonError(403, 'Only admins and Coordinators can use Classroom.');
      // They were never sent the deleted classwork, so saving Trash must not lose it.
      if (key === 'trash' && Array.isArray(body.data)) body.data = [...body.data, ...((before as any[]) ?? []).filter((e) => e.kind === 'classwork')];
    }
    const refused = await gate(auth.supabase, auth.admin, needsFor(key, before, body.data, trash));
    if (refused) return jsonError(403, refused);
  }
  const result = await saveStore(auth.supabase, auth.admin.id, String(body.key), body.data, Number(body.version));
  return result.ok ? jsonOk({ version: result.version }) : jsonError(409, result.error);
};
