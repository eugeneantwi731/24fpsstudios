import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../../lib/admin-auth';
import { gate, type Act } from '../../../../lib/admin/access';
import { isAdmin } from '../../../../lib/admin/permissions';
import { addNote, deleteApplication, emailApplicant, purgeApplication, restoreApplication, setState } from '../../../../lib/admin/applications';

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = await request.formData();
  const field = (name: string) => String(form.get(name) ?? '');
  const { supabase: db, admin } = auth;
  const id = params.id!;
  const env = (locals as any).runtime?.env;
  const locked: Act | undefined = field('action') === 'delete' ? 'delete' : field('action') === 'restore' ? 'restore'
    : field('action') === 'state' && ['approved', 'rejected'].includes(field('state')) ? 'decide' : undefined;
  if (field('action') === 'purge' && !isAdmin(admin.role)) return jsonError(403, 'Only an admin can delete for good.');
  if (locked) {
    const { data: row } = await db.from('join_submissions').select('full_name').eq('id', id).maybeSingle();
    const refused = await gate(db, admin, [{ act: locked, area: locked === 'restore' ? 'Trash' : 'Applications', item: row?.full_name ?? '' }]);
    if (refused) return jsonError(403, refused);
  }
  const actions = {
    delete: () => deleteApplication(db, admin, id),
    restore: () => restoreApplication(db, admin, id),
    purge: () => purgeApplication(db, id),
    state: () => setState(db, admin, id, field('state')),
    note: () => addNote(db, admin, id, field('note')),
    email: () => emailApplicant(db, env, admin, id, field('subject'), field('body')),
  };
  const action = actions[field('action') as keyof typeof actions];
  if (!action) return jsonError(400, 'Unknown action.');
  const result = await action();
  return result.ok ? jsonOk() : jsonError(400, result.error);
};
