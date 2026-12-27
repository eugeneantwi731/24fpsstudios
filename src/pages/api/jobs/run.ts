// Lets a timer outside the site run the jobs even when nobody is visiting. It needs the
// JOBS_KEY secret; without one this address does not exist.
import type { APIRoute } from 'astro';
import { getAdminSupabase } from '../../../lib/supabase-admin';
import { runJobs } from '../../../lib/crew/jobs';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const env = (locals as any).runtime?.env;
  if (!env?.JOBS_KEY || request.headers.get('x-jobs-key') !== env.JOBS_KEY) return new Response('Not found', { status: 404 });
  return new Response(JSON.stringify(await runJobs(env, getAdminSupabase(env))), { headers: { 'Content-Type': 'application/json' } });
};
