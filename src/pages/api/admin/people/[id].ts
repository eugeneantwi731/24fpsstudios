import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../../lib/admin-auth';
import { changeRow, setCoordinator, withDefaults } from '../../../../lib/admin/access';
import { removePerson, resendInvite, resetPerson, updatePerson } from '../../../../lib/admin/people';

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = Object.fromEntries(await request.formData()) as Record<string, string>;
  const env = (locals as any).runtime?.env;
  const id = params.id!;
  const actions = {
    update: () => updatePerson(auth.supabase, auth.admin, id, { name: form.name, username: form.username, email: form.email, role: form.role === 'coordinator' ? 'editor' : form.role }),
    reset: () => resetPerson(auth.supabase, env, auth.admin, id, form.firstPassword),
    resend: () => resendInvite(auth.supabase, env, auth.admin, id),
    remove: () => removePerson(auth.supabase, auth.admin, id),
  };
  const run = actions[form.action as keyof typeof actions];
  if (!run) return jsonError(400, 'Unknown action');
  const result = await run();
  if (result.ok && form.action === 'update' && form.role) await changeRow(auth.supabase, 'access', (data) => {
    const access = setCoordinator(withDefaults(data), id, form.role === 'coordinator');
    if (form.role === 'admin') delete access.perm[id];
    return access;
  });
  return result.ok ? jsonOk({ ...result }) : jsonOk({ error: result.error, fields: result.fields }, result.status);
};
