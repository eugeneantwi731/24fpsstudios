import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../../lib/admin-auth';
import { addNote, emailApplicant, setState } from '../../../../lib/admin/applications';

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = await request.formData();
  const field = (name: string) => String(form.get(name) ?? '');
  const { supabase: db, admin } = auth;
  const id = params.id!;
  const env = (locals as any).runtime?.env;
  const actions = {
    state: () => setState(db, admin, id, field('state')),
    note: () => addNote(db, admin, id, field('note')),
    email: () => emailApplicant(db, env, admin, id, field('subject'), field('body')),
  };
  const action = actions[field('action') as keyof typeof actions];
  if (!action) return jsonError(400, 'Unknown action.');
  const result = await action();
  return result.ok ? jsonOk() : jsonError(400, result.error);
};
