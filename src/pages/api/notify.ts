import type { APIRoute } from 'astro';
import { notifySoon } from '../../lib/admin/notify';

export const prerender = false;

// Public, and takes nothing: it only sends what has arrived and not been told yet.
// The member form calls it after sending, and a daily timer calls it for the evening email.
export const POST: APIRoute = async ({ locals }) => {
  await notifySoon(locals);
  return new Response(null, { status: 204 });
};
