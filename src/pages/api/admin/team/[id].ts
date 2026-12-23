import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../../lib/admin-auth';
import { approve, askForChanges, removeMember, restoreMember, saveMember, saveSubmission, turnDown } from '../../../../lib/admin/team';
import { profileInput } from '../../../../lib/admin/team-input';

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = await request.formData();
  const { supabase: db, admin } = auth;
  const id = params.id!;
  const input = () => profileInput(form);
  const actions = {
    approve: () => approve(db, admin, id, input(), String(form.get('mergeInto') ?? '') || undefined),
    'save-submission': () => saveSubmission(db, admin, id, input()),
    'turn-down': () => turnDown(db, admin, id),
    save: () => saveMember(db, admin, id, input(), form.get('shown') === 'on'),
    remove: () => removeMember(db, admin, id),
    restore: () => restoreMember(db, admin, id),
    ask: () => askForChanges(db, admin, id, String(form.get('token') ?? '')),
  };
  const action = actions[String(form.get('action')) as keyof typeof actions];
  if (!action) return jsonError(400, 'Unknown action.');
  const result = await action();
  return result.ok ? jsonOk({ id: result.id }) : jsonError(400, result.error);
};
