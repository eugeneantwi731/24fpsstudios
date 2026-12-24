import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../lib/admin-auth';
import { siteKey } from '../../../lib/public/files';

export const prerender = false;

/** Saves a picture to the computer. A link straight to cdn.24fpsstudios.com only opens it. */
export const GET: APIRoute = async ({ url, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const env = (locals as any).runtime?.env;
  const key = siteKey(env, url.searchParams.get('u') ?? '');
  const found = key ? await env?.FILES?.get(key) : null;
  if (!found) return jsonError(404, 'That file is not there.');
  return new Response(found.body, {
    headers: {
      'Content-Type': found.httpMetadata?.contentType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${key.split('/').pop()!.replace(/[^\w.-]/g, '-')}"`,
      'Cache-Control': 'private, no-store',
    },
  });
};
