import type { APIRoute } from 'astro';
import { checkBuilt, keepBuilt } from '../../lib/public/builtin-server';
import { splitName } from '../../scripts/name-parts';

export const prerender = false;

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Asked just before a profile is sent: is the form open, and are the added questions answered? */
export const POST: APIRoute = async ({ request, locals }) => {
  const env = (locals as any).runtime?.env;
  const input = await request.json().catch(() => null);
  if (!input) return reply(400, { error: 'Please try again.' });
  const checked = await checkBuilt(env, 'member', input, request.headers.get('cf-connecting-ip') ?? '', input.locked && typeof input.locked === 'object' ? input.locked : {});
  if (checked.error) return reply(400, { error: checked.error });
  if (checked.view && (checked.token || Object.keys(checked.answers!).length)) {
    const who = { name: splitName(String(input.name ?? '').slice(0, 200)), email: String(input.email ?? '').slice(0, 200) };
    await keepBuilt(env, checked.view.form.id, checked.token!, Object.keys(checked.answers!).length ? { ...who, ...checked.answers } : {});
  }
  return reply(200, { ok: true });
};
