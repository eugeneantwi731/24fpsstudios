import type { APIRoute } from 'astro';
import { saved } from '../../../../lib/public/content';
import { formMember } from '../../../../lib/public/member';
import { formLive, memberGate } from '../../../../lib/public/forms';
import { ANSWER_URL, checkUpload, fileKey } from '../../../../lib/public/files';

export const prerender = false;

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ params, request, locals, cookies }) => {
  const env = (locals as any).runtime?.env;
  if (!env?.PRIVATE) return reply(503, { error: 'Uploading is not set up yet.' });
  if (Number(request.headers.get('content-length') ?? 0) > 11 * 1024 * 1024) return reply(413, { error: 'Keep the file under 10 MB.' });
  const data = await request.formData().catch(() => null);
  const file = data?.get('file');
  if (!data || !(file instanceof File)) return reply(400, { error: 'Choose a file.' });
  const form = ((await saved(env, 'forms')) ?? []).find((f) => f.slug === params.slug);
  const q = form?.fields.find((x: any) => x.id === data.get('question') && x.type === 'file' && !x.lock);
  // A closed form takes files only from someone holding a personal link.
  const link = String(data.get('token') ?? '');
  const linked = !!link && !!form?.sent?.some((x: any) => x.token === link && !x.cancelled);
  if (!form || !q || !(formLive(form, 0) || linked)) return reply(404, { error: 'This form is not taking files.' });
  if (memberGate(form, form.who === 'members' ? await formMember(env, cookies) : null, [], linked)) return reply(403, { error: 'Sign in to Crew to send files here.' });
  const key = `uploads:${request.headers.get('cf-connecting-ip') ?? 'local'}`;
  const count = Number((await env.SESSIONS?.get(key)) ?? 0);
  if (count >= 10) return reply(429, { error: 'That is a lot of files. Please try again later.' });
  const problem = checkUpload(file, q.accept);
  if (problem) return reply(400, { error: problem });
  const path = fileKey(`answers/${form.id}`, file.name);
  await env.PRIVATE.put(path, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  await env.SESSIONS?.put(key, String(count + 1), { expirationTtl: 3600 });
  return reply(200, { url: ANSWER_URL + path });
};
