import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { isAdmin } from '../../../lib/admin/permissions';
import { mail } from '../../../lib/crew/mail';
import { addFeedback, setFeedbackStatus } from '../../../lib/admin/feedback';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const input = await request.json().catch(() => ({}));
  const person = { id: auth.admin.id, name: auth.admin.name };

  if (input.op === 'add') {
    try {
      return jsonOk({ item: await addFeedback(auth.supabase, person, input.item) });
    } catch (e) {
      return jsonError(400, (e as Error).message);
    }
  }
  if (!isAdmin(auth.admin.role)) return jsonError(403, 'Only admins can change a report.');
  const item = await setFeedbackStatus(auth.supabase, person, Number(input.id), String(input.st), String(input.note ?? ''));
  if (!item) return jsonError(400, 'That report could not be changed.');
  // The sender hears about it by email when their account has one. The change is already kept.
  const { data: who } = await auth.supabase.from('admin_users').select('email').eq('id', item.by).maybeSingle();
  if (who?.email && item.by !== person.id) {
    const note = item.notes[item.notes.length - 1];
    const label: Record<string, string> = { look: 'being looked into', fixed: 'fixed', no: 'not being done' };
    await mail((locals as any).runtime?.env, 'feedback-update', { email: who.email, first: String(item.name).split(' ')[0] }, {
      by: person.name, what: item.kind === 'idea' ? 'idea' : 'problem', st: item.st, label: label[item.st] ?? item.st, words: item.text, note: note.text,
      link: 'https://admin.24fpsstudios.com/#feedback',
    });
  }
  return jsonOk({ item });
};
