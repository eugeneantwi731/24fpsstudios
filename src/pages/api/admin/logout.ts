import type { APIRoute } from 'astro';
import { destroySession } from '../../../lib/admin/sessions';
import { adminHref } from '../../../lib/admin/routing';

export const prerender = false;

export const POST: APIRoute = async ({ cookies, redirect, locals, url }) => {
  const token = cookies.get('admin_session')?.value;
  if (token) {
    await destroySession((locals as any).runtime?.env.SESSIONS, token);
    cookies.delete('admin_session', { path: '/' });
  }
  return redirect(adminHref(url.hostname, '/sign-in'));
};
