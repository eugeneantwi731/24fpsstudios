// The mail Worker (workers/replies) posts here when someone answers one of our emails.
import type { APIRoute } from 'astro';
import { jsonOk, jsonError } from '../../lib/admin-auth';
import { addIncoming, parseAddress, stripQuoted } from '../../lib/admin/replies';
import { keepFiles } from '../../lib/admin/mail-files';
import { notifySoon } from '../../lib/admin/notify';
import { getAdminSupabase } from '../../lib/supabase-admin';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const env = (locals as any).runtime?.env;
  if (!env?.INBOUND_SECRET || request.headers.get('x-inbound-secret') !== env.INBOUND_SECRET) return jsonError(403, 'Not allowed.');
  const { to, name, text, files } = await request.json().catch(() => ({}));
  const ref = parseAddress(String(to ?? ''));
  if (!ref) return jsonOk({ filed: false });
  const kept = await keepFiles(env.PRIVATE, files);
  const filed = await addIncoming(getAdminSupabase(env), ref, { name: String(name ?? ''), text: stripQuoted(String(text ?? '')), files: kept });
  if (filed) await notifySoon(locals);
  return jsonOk({ filed });
};
