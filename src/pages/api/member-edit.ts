import type { APIRoute } from 'astro';
import { getAdminSupabase } from '../../lib/supabase-admin';
import { resubmit } from '../../lib/admin/team';
import { answers, claimCopy } from '../../lib/public/form-copy';
import { later } from '../../lib/crew/later';
import { mail } from '../../lib/crew/mail';
import { setGrad } from '../../lib/admin/grad';
import { readRow } from '../../lib/admin/access';

import { notifySoon } from '../../lib/admin/notify';

export const prerender = false;

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request, locals }) => {
  const input: any = await request.json().catch(() => null);
  const text = (v: unknown, max = 200) => String(v ?? '').slice(0, max);
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 20).map((x) => text(x, 300)) : []);
  if (!input) return reply(400, { error: 'Please try again.' });
  const db = getAdminSupabase((locals as any).runtime?.env);

  // A new profile has just been sent: keep its graduation beside it, once.
  if (input.newFor) {
    const { data } = await db.from('member_submissions').select('*').eq('email', text(input.newFor)).order('created_at', { ascending: false }).limit(1);
    const row = data?.[0];
    if (row && Date.now() - Date.parse(row.created_at) < 10 * 60_000) {
      const grad = text(input.grad, 7);
      if (grad && !(await readRow(db, 'grad'))?.[row.id]) await setGrad(db, row.id, grad);
      if (input.copy !== false && await claimCopy(db, row)) await later(locals, mail((locals as any).runtime?.env, 'form-copy', { email: row.email, first: String(row.name).split(' ')[0] }, answers(row, grad)));
    }
    return reply(200, { ok: true });
  }
  const result = await resubmit(db, text(input.token, 32), {
    name: text(input.name), nickname: text(input.nickname), category: text(input.category, 30), program: text(input.program),
    role: text(input.role), expertise: list(input.expertise), bio: text(input.bio, 3000), email: text(input.email),
    portfolio: text(input.portfolio, 300), socials: list(input.socials),
    photo: typeof input.photo === 'string' ? input.photo : undefined,
  });
  if (result.ok && result.id) await setGrad(db, result.id, text(input.category, 30) === 'faculty' ? '' : text(input.grad, 7));
  if (result.ok) await notifySoon(locals, `${text(input.name)} sent their profile changes`);
  return result.ok ? reply(200, { ok: true }) : reply(400, { error: result.error });
};
