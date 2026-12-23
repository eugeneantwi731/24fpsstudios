import type { APIRoute } from 'astro';
import { emailTaken } from '../../lib/member-check';
import { getAdminSupabase } from '../../lib/supabase-admin';

export const prerender = false;

// The member form asks here, so the browser never needs to read submissions.
// The address travels in the body, to keep it out of logs.
export const POST: APIRoute = async ({ request, locals }) => {
  const { email } = await request.json().catch(() => ({}));
  if (typeof email !== 'string' || !email) return Response.json({ error: 'Email required' }, { status: 400 });
  try {
    const db = getAdminSupabase((locals as any).runtime?.env);
    return Response.json({ taken: await emailTaken(db, email) });
  } catch (e) {
    console.error('[member-check]', e);
    return Response.json({ error: 'Could not check' }, { status: 500 });
  }
};
