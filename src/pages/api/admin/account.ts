import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { updateAccount } from '../../../lib/admin/people';
import { MAILS, changeRow, withDefaults } from '../../../lib/admin/access';
import { adminCookie, dropOldCookie } from '../../../lib/admin/enter';
import { createSession } from '../../../lib/admin/sessions';
import { pairSignedIn } from '../../../lib/admin/link';
import { getAccount, resolveCrew } from '../../../lib/crew/accounts';
import { COOKIE, keepSignedIn } from '../../../lib/crew/web';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals });
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = await request.formData();
  const text = (k: string) => form.get(k)?.toString() ?? '';
  // Signed in to Crew here too: a new password is for both.
  const kv = (locals as any).runtime?.env?.SESSIONS;
  const crewToken = cookies.get(COOKIE)?.value;
  const member = text('newPassword') && crewToken ? await resolveCrew(auth.supabase, kv, crewToken) : null;
  if (member) {
    const { data: me } = await auth.supabase.from('admin_users').select('email').eq('id', auth.admin.id).maybeSingle();
    await pairSignedIn(auth.supabase, auth.admin.id, me?.email ?? '', member);
  }
  const result = await updateAccount(auth.supabase, auth.admin, {
    photo: text('photo') || undefined,
    name: text('name'), roleLine: text('roleLine'), email: text('email'),
    notifyWhen: text('notifyWhen'),
    currentPassword: text('currentPassword'), newPassword: text('newPassword'), again: text('again'),
  });
  if (!result.ok) return jsonOk({ error: result.error, fields: result.fields }, result.status);
  await changeRow(auth.supabase, 'access', (data) => {
    const access = withDefaults(data);
    const mail = Object.fromEntries(MAILS.map((kind) => [kind, form.has(`mail_${kind}`)]));
    return { ...access, prefs: { ...access.prefs, [auth.admin.id]: { mail } } };
  });
  // A new password ends every session, so this one is replaced.
  if (result.session) {
    const env = (locals as any).runtime?.env;
    const token = await createSession(env.SESSIONS, result.session, true);
    cookies.set('admin_session', token, adminCookie(request, true));
    // The same change ended the Crew session, so this device gets a new one there too.
    const fresh = member && (await getAccount(auth.supabase, member.id));
    if (fresh) await keepSignedIn({ cookies, locals, request }, fresh, true);
  }
  const done = jsonOk({ passwordChanged: Boolean(result.session) });
  return result.session ? dropOldCookie(done, request) : done;
};
