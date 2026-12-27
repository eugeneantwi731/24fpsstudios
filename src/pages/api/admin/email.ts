import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { paragraphs, sendEmail, signature } from '../../../lib/admin/email';
import { quoted, replyAddress, type Message } from '../../../lib/admin/replies';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const { to, subject, body, messageId, thread } = await request.json().catch(() => ({}));
  if (!/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(to ?? '') || !String(subject ?? '').trim() || !String(body ?? '').trim()) {
    return jsonError(400, 'Add a subject and a message.');
  }
  const { data: who } = await auth.supabase.from('admin_users').select('name, username, role_line').eq('id', auth.admin.id).maybeSingle();
  const html = paragraphs(String(body)) + signature({ name: who?.name || who?.username || '24fps', roleLine: who?.role_line || '24fps' });
  const env = (locals as any).runtime?.env;
  // Answering a message: show what they wrote, and let their reply come back to it.
  let extra = '', replyTo: string | undefined;
  if (messageId) {
    const { data: row } = await auth.supabase.from('admin_store').select('data').eq('key', 'messages').maybeSingle();
    const message = (row?.data as Message[] | undefined)?.find((m) => m.id === Number(messageId) && m.email === to);
    if (message) {
      extra = quoted(message);
      // Only once Cloudflare is receiving for this address, or their reply would bounce.
      if (env?.REPLY_DOMAIN) replyTo = replyAddress(message, env.REPLY_DOMAIN);
    }
  }
  // A new email starts its own conversation, so the answer has somewhere to go.
  else if (env?.REPLY_DOMAIN && Number.isSafeInteger(thread?.id) && Date.parse(thread?.at)) replyTo = replyAddress(thread, env.REPLY_DOMAIN);
  const sent = await sendEmail(env, { to, subject: String(subject).trim(), html: html + extra, replyTo });
  return sent.ok ? jsonOk() : jsonError(400, sent.error);
};
