import type { APIRoute } from 'astro';
import { rateLimit, clientIp, tooManyRequests } from '../../../lib/rate-limit';
import { fileKey } from '../../../lib/public/files';
import { classroomFor } from '../../../lib/crew/roster';
import { FILE_BYTES, typeOf, uploadError } from '../../../lib/crew/files';
import { refuse, reply, setup, signedIn } from '../../../lib/crew/web';

export const prerender = false;

/** One file per request, sent as the body itself so a large video is not held twice. */
export const POST: APIRoute = async (ctx) => {
  const me = await signedIn(ctx);
  if (!me) return refuse('Sign in again.', 401);
  if (!rateLimit(`crew:upload:${clientIp(ctx.request)}`, 60, 15 * 60_000)) return tooManyRequests('Too many uploads. Wait a few minutes.');
  const { env, db } = setup(ctx.locals);
  if (!env?.PRIVATE) return refuse('File storage is not set up yet.', 503);
  const name = String(ctx.url.searchParams.get('name') ?? '').slice(-120);
  const size = Number(ctx.request.headers.get('content-length'));
  const problem = uploadError(name, size);
  if (problem) return refuse(problem);
  const { viewer } = await classroomFor(db, me);
  const key = fileKey(`classroom/${viewer.uid}`, name);
  const body = size > FILE_BYTES ? ctx.request.body : await ctx.request.arrayBuffer();
  await env.PRIVATE.put(key, body, { httpMetadata: { contentType: typeOf(name) } });
  return reply({ n: name, key, size });
};
