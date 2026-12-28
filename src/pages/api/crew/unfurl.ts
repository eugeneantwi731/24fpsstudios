import type { APIRoute } from 'astro';
import { cardFor } from '../../../lib/crew/unfurl';
import { refuse, reply, setup, signedIn } from '../../../lib/crew/web';
import { rateLimit, clientIp, tooManyRequests } from '../../../lib/rate-limit';

export const prerender = false;

export const POST: APIRoute = async (ctx) => {
  if (!await signedIn(ctx)) return refuse('Sign in again.', 401);
  if (!rateLimit(`crew:unfurl:${clientIp(ctx.request)}`, 120, 5 * 60_000)) return tooManyRequests('Too many links at once.');
  const op: any = await ctx.request.json().catch(() => null);
  return reply({ card: await cardFor(setup(ctx.locals).env, String(op?.url ?? '')) }, 200);
};
