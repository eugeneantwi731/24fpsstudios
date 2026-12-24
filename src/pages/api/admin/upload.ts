import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { checkUpload, fileKey, publicUrl } from '../../../lib/public/files';

export const prerender = false;

/** A picture or file added in the admin goes to R2; the lists keep only its address. */
export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const env = (locals as any).runtime?.env;
  if (!env?.FILES) return jsonError(503, 'File storage is not set up yet.');
  const file = (await request.formData().catch(() => null))?.get('file');
  if (!(file instanceof File)) return jsonError(400, 'Choose a file.');
  const problem = checkUpload(file);
  if (problem) return jsonError(400, problem);
  const key = fileKey('site', file.name);
  await env.FILES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type, cacheControl: 'public, max-age=31536000, immutable' } });
  return jsonOk({ url: publicUrl(env, key) });
};
