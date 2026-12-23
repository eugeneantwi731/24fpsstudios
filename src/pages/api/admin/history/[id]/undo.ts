import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../../../lib/admin-auth';
import { undo } from '../../../../../lib/admin/history';
import '../../../../../lib/admin/people'; // registers how to undo changes to people
import '../../../../../lib/admin/applications'; // and to applications
import '../../../../../lib/admin/team'; // and the team
import '../../../../../lib/admin/store-history'; // and the saved lists

export const prerender = false;

const MESSAGES = {
  newer_change: 'It was changed again after this.',
  not_undoable: 'This change cannot be undone.',
  already_undone: 'This change was already undone.',
};

export const POST: APIRoute = async ({ params, request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const force = (await request.formData()).get('force') === 'yes';
  const result = await undo(auth.supabase, params.id!, auth.admin.id, force);
  return result.ok ? jsonOk() : jsonOk({ reason: result.reason, error: MESSAGES[result.reason] }, 409);
};
