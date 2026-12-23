import type { APIRoute } from 'astro';
import { getAdminSupabase } from '../../lib/supabase-admin';
import { resubmit } from '../../lib/admin/team';

import { notifySoon } from '../../lib/admin/notify';

export const prerender = false;

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request, locals }) => {
  const input = await request.json().catch(() => null);
  const text = (v: unknown, max = 200) => String(v ?? '').slice(0, max);
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 20).map((x) => text(x, 300)) : []);
  if (!input) return reply(400, { error: 'Please try again.' });
  const result = await resubmit(getAdminSupabase((locals as any).runtime?.env), text(input.token, 32), {
    name: text(input.name), nickname: text(input.nickname), category: text(input.category, 30), program: text(input.program),
    role: text(input.role), expertise: list(input.expertise), bio: text(input.bio, 3000), email: text(input.email),
    portfolio: text(input.portfolio, 300), socials: list(input.socials),
    photo: typeof input.photo === 'string' ? input.photo : undefined,
  });
  if (result.ok) await notifySoon(locals, `${text(input.name)} sent their profile changes`);
  return result.ok ? reply(200, { ok: true }) : reply(400, { error: result.error });
};
