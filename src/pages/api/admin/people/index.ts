import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../../lib/admin-auth';
import { changeRow, setCoordinator, withDefaults } from '../../../../lib/admin/access';
import { addPerson } from '../../../../lib/admin/people';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = Object.fromEntries(await request.formData()) as Record<string, string>;
  const result = await addPerson(auth.supabase, (locals as any).runtime?.env, auth.admin, {
    name: form.name, username: form.username, email: form.email, role: form.role, firstPassword: form.firstPassword,
  });
  if (result.ok && form.role === 'coordinator') await changeRow(auth.supabase, 'access', (data) => setCoordinator(withDefaults(data), result.id, true));
  return result.ok ? jsonOk({ ...result }, 201) : jsonOk({ error: result.error, fields: result.fields }, result.status);
};
