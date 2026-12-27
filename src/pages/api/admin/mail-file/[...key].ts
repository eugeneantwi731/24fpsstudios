// A file from someone's email: only signed-in admin people can open it.
import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../../lib/admin-auth';
import { serveFile } from '../../../../lib/crew/serve';

export const prerender = false;

export const GET: APIRoute = async ({ params, request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const key = String(params.key ?? '');
  if (!key.startsWith('mail/')) return jsonError(404, 'Not found.');
  return serveFile((locals as any).runtime?.env?.PRIVATE, key, request);
};
