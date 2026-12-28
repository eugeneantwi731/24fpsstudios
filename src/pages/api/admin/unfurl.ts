import type { APIRoute } from 'astro';
import { requireRole, jsonError } from '../../../lib/admin-auth';
import { cardFor } from '../../../lib/crew/unfurl';
import { rateLimit, clientIp, tooManyRequests } from '../../../lib/rate-limit';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  if (!rateLimit(`admin:unfurl:${clientIp(request)}`, 120, 5 * 60_000)) return tooManyRequests('Too many links at once.');
  const op: any = await request.json().catch(() => null);
  const card = await cardFor((locals as any).runtime?.env, String(op?.url ?? ''));
  return new Response(JSON.stringify({ card }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
};
