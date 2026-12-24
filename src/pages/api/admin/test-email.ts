import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { rateLimit, tooManyRequests } from '../../../lib/rate-limit';
import { sendEmail } from '../../../lib/admin/email';
import { testEmail } from '../../../lib/admin/test-email';

export const prerender = false;

export const POST: APIRoute = async ({ cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  if (!rateLimit(`test-email:${auth.admin.id}`, 5, 15 * 60_000)) return tooManyRequests('That is a lot of test emails. Try again in 15 minutes.');
  const result = await testEmail(auth.supabase, auth.admin.id, (m) => sendEmail((locals as any).runtime?.env, m));
  return result.ok ? jsonOk({ message: result.message }) : jsonError(400, result.message);
};
