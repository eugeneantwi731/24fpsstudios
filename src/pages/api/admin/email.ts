import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { paragraphs, sendEmail, signature } from '../../../lib/admin/email';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const { to, subject, body } = await request.json().catch(() => ({}));
  if (!/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(to ?? '') || !String(subject ?? '').trim() || !String(body ?? '').trim()) {
    return jsonError(400, 'Add a subject and a message.');
  }
  const { data: who } = await auth.supabase.from('admin_users').select('name, username, role_line').eq('id', auth.admin.id).maybeSingle();
  const html = paragraphs(String(body)) + signature({ name: who?.name || who?.username || '24fps', roleLine: who?.role_line || '24fps' });
  const sent = await sendEmail((locals as any).runtime?.env, { to, subject: String(subject).trim(), html });
  return sent.ok ? jsonOk() : jsonError(400, sent.error);
};
