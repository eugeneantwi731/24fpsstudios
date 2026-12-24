import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { editAnswers } from '../../../lib/public/content';

export const prerender = false;

/** Marks answers read, deletes them, or puts restored ones back. */
export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.put) || !Array.isArray(body.remove)) return jsonError(400, 'That did not save.');
  const put = body.put.filter((r: any) => Number.isInteger(r?.id) && Number.isInteger(r?.form) && typeof r.at === 'string');
  const done = await editAnswers(auth.supabase, { put, remove: body.remove.filter(Number.isInteger) });
  return done ? jsonOk() : jsonError(409, 'That did not save. Please try again.');
};
