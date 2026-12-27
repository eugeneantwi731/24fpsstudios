import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../../lib/admin-auth';
import { fileKey } from '../../../../lib/public/files';
import { FILE_BYTES, typeOf, uploadError } from '../../../../lib/crew/files';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals, url }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const env = (locals as any).runtime?.env;
  if (!env?.PRIVATE) return jsonError(503, 'File storage is not set up yet.');
  const name = String(url.searchParams.get('name') ?? '').slice(-120);
  const size = Number(request.headers.get('content-length'));
  const problem = uploadError(name, size);
  if (problem) return jsonError(400, problem);
  const key = fileKey(`adminchat/${auth.admin.id}`, name);
  const body = size > FILE_BYTES ? request.body : await request.arrayBuffer();
  await env.PRIVATE.put(key, body, { httpMetadata: { contentType: typeOf(name) } });
  return new Response(JSON.stringify({ n: name, key, size }), { headers: { 'Content-Type': 'application/json' } });
};
