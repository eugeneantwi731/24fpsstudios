import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../../lib/admin-auth';
import { approve, askForChanges, removeMember, restoreMember, saveMember, saveSubmission, turnDown } from '../../../../lib/admin/team';
import { gate, type Act } from '../../../../lib/admin/access';
import { listAccounts } from '../../../../lib/crew/accounts';
import { profileOwner } from '../../../../lib/crew/profile';
import { setGrad } from '../../../../lib/admin/grad';
import { later } from '../../../../lib/crew/later';
import { mail } from '../../../../lib/crew/mail';
import { profileInput } from '../../../../lib/admin/team-input';

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = await request.formData();
  const { supabase: db, admin } = auth;
  const id = params.id!;
  const input = () => profileInput(form);
  const action_ = String(form.get('action'));
  const locked: Act | undefined = ['approve', 'turn-down', 'ask'].includes(action_) ? 'approve' : action_ === 'remove' ? 'delete' : action_ === 'restore' ? 'restore' : undefined;
  // Deleting and restoring are admin work; an editor who was given access does them as one.
  const actor = locked === 'delete' || locked === 'restore' ? { ...admin, role: 'admin' as const } : admin;
  if (locked) {
    const table = ['remove', 'restore'].includes(action_) ? 'members' : 'member_submissions';
    let { data: row } = await db.from(table).select('name').eq('id', id).maybeSingle();
    if (!row) ({ data: row } = await db.from('members').select('name').eq('id', id).maybeSingle());
    const refused = await gate(db, admin, [{ act: locked, area: locked === 'restore' ? 'Trash' : 'Team', item: row?.name ?? '' }]);
    if (refused) return jsonError(403, refused);
  }
  const actions = {
    // A member's own change updates their profile and never makes a second one.
    approve: async () => approve(db, admin, id, input(), String(form.get('mergeInto') ?? '') || await profileOwner(db, listAccounts, id)),
    'save-submission': () => saveSubmission(db, admin, id, input()),
    'turn-down': () => turnDown(db, admin, id),
    save: () => saveMember(db, admin, id, input(), form.get('shown') === 'on'),
    remove: () => removeMember(db, actor, id),
    restore: () => restoreMember(db, actor, id),
    ask: () => askForChanges(db, admin, id, String(form.get('token') ?? '')),
  };
  const action = actions[String(form.get('action')) as keyof typeof actions];
  if (!action) return jsonError(400, 'Unknown action.');
  const result = await action();
  if (result.ok && form.has('grad') && ['save', 'approve'].includes(action_)) await setGrad(db, result.id ?? id, form.get('category') === 'faculty' ? '' : String(form.get('grad')));
  if (result.ok && action_ === 'approve') {
    const { data: live } = await db.from('members').select('name, email, slug').eq('id', result.id ?? id).maybeSingle();
    if (live?.email) await later(locals, mail((locals as any).runtime?.env, 'profile-ok', { email: live.email, first: String(live.name).split(' ')[0] }, { slug: live.slug }));
  }
  return result.ok ? jsonOk({ id: result.id }) : jsonError(400, result.error);
};
