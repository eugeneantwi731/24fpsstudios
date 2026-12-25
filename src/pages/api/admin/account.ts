import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { updateAccount } from '../../../lib/admin/people';
import { changeRow, withDefaults } from '../../../lib/admin/access';
import { createSession } from '../../../lib/admin/sessions';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals });
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = await request.formData();
  const text = (k: string) => form.get(k)?.toString() ?? '';
  const result = await updateAccount(auth.supabase, auth.admin, {
    photo: text('photo') || undefined,
    name: text('name'), roleLine: text('roleLine'), email: text('email'),
    notifyApps: form.has('notifyApps'), notifyMessages: form.has('notifyMessages'), notifyProfiles: form.has('notifyProfiles'),
    notifyWhen: text('notifyWhen'),
    currentPassword: text('currentPassword'), newPassword: text('newPassword'), again: text('again'),
  });
  if (!result.ok) return jsonOk({ error: result.error, fields: result.fields }, result.status);
  await changeRow(auth.supabase, 'access', (data) => {
    const access = withDefaults(data);
    return { ...access, prefs: { ...access.prefs, [auth.admin.id]: { answers: form.has('notifyAnswers'), access: form.has('notifyAccess') } } };
  });
  // A new password ends every session, so this one is replaced.
  if (result.session) {
    const env = (locals as any).runtime?.env;
    const token = await createSession(env.SESSIONS, result.session, false);
    cookies.set('admin_session', token, { path: '/', httpOnly: true, secure: true, sameSite: 'lax' });
  }
  return jsonOk({ passwordChanged: Boolean(result.session) });
};
