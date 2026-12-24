import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../../lib/admin-auth';

export const prerender = false;

/** Opens a file someone uploaded on a form. Signed-in editors only; always downloads. */
export const GET: APIRoute = async ({ params, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const found = await (locals as any).runtime?.env?.PRIVATE?.get(String(params.key));
  if (!found) return jsonError(404, 'That file is not there.');
  const name = String(params.key).split('/').pop()!.replace(/[^\w.-]/g, '-');
  return new Response(found.body, {
    headers: {
      'Content-Type': found.httpMetadata?.contentType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${name}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
};
