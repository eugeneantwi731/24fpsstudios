import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../../lib/admin-auth';
import { addMember } from '../../../../lib/admin/team';
import { setGrad } from '../../../../lib/admin/grad';
import { profileInput } from '../../../../lib/admin/team-input';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = await request.formData();
  const result = await addMember(auth.supabase, auth.admin, profileInput(form), form.get('shown') === 'on');
  if (result.ok && result.id && form.has('grad')) await setGrad(auth.supabase, result.id, form.get('category') === 'faculty' ? '' : String(form.get('grad')));
  return result.ok ? jsonOk({ id: result.id }) : jsonError(400, result.error);
};
