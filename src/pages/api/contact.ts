import type { APIRoute } from 'astro';
import { getAdminSupabase } from '../../lib/supabase-admin';
import { addMessage } from '../../lib/public/content';

export const prerender = false;

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request, locals }) => {
  const env = (locals as any).runtime?.env;
  const input = await request.json().catch(() => null);
  if (!input) return reply(400, { error: 'Please fill in every field.' });
  // A field people cannot see: only a robot fills it in.
  if (input.website) return reply(200, { ok: true });
  // Five messages an hour from one place.
  const kv = env?.SESSIONS;
  const key = `contact:${request.headers.get('cf-connecting-ip') ?? 'local'}`;
  const sent = Number((await kv?.get(key)) ?? 0);
  if (sent >= 5) return reply(429, { error: 'That is a lot of messages. Please try again later.' });
  const result = await addMessage(getAdminSupabase(env), input);
  if (!result.ok) return reply(400, { error: result.error });
  await kv?.put(key, String(sent + 1), { expirationTtl: 3600 });
  return reply(200, { ok: true });
};
