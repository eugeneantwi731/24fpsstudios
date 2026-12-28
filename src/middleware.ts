import { defineMiddleware } from 'astro:middleware';
import { getAdminSupabase } from './lib/supabase-admin';
import { note } from './lib/admin/activity';
import { adminHref, routeFor } from './lib/admin/routing';
import { resolveSession, slideSession } from './lib/admin/sessions';
import { adminCookie } from './lib/admin/enter';
import { runJobs } from './lib/crew/jobs';

// Looked at no more than once every few minutes by each running copy of the site.
let looked = 0;
function jobs(locals: any) {
  const env = locals.runtime?.env, wait = locals.runtime?.ctx?.waitUntil;
  if (!wait || !env?.SUPABASE_SERVICE_ROLE_KEY || Date.now() - looked < 5 * 60_000) return;
  looked = Date.now();
  locals.runtime.ctx.waitUntil(runJobs(env, getAdminSupabase(env)).catch((err) => console.error('[jobs]', err)));
}

const PUBLIC_PAGES = ['/admin/sign-in', '/admin/invite', '/admin/reset'];
const PUBLIC_API = ['/api/admin/login', '/api/admin/logout', '/api/admin/password/request', '/api/admin/password/set', '/api/admin/google'];

const clean = (path: string) => path.replace(/\/+$/, '') || '/';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname, hostname, search } = context.url;

  jobs(context.locals);
  const route = routeFor(hostname, clean(pathname));
  if (route.kind === 'notFound') return new Response('Not found', { status: 404 });
  if (route.kind === 'redirect') return context.redirect(route.to + search);

  const path = route.kind === 'rewrite' ? route.to : clean(pathname);
  const proceed = () => (route.kind === 'rewrite' ? next(path + search) : next());

  const isApi = path.startsWith('/api/admin');
  const isPage = path === '/admin' || path.startsWith('/admin/');
  if (!isApi && !isPage) return proceed();
  if (PUBLIC_PAGES.includes(path) || PUBLIC_API.includes(path)) return proceed();

  const signIn = adminHref(hostname, '/sign-in');
  const token = context.cookies.get('admin_session')?.value;
  const env = (context.locals as any).runtime?.env;
  const user = token ? await resolveSession(getAdminSupabase(env), env.SESSIONS, token) : null;

  if (!user) {
    if (token) context.cookies.delete('admin_session', { path: '/' });
    return isApi ? new Response(JSON.stringify({ error: 'Not authenticated' }), { status: 401 }) : context.redirect(signIn);
  }
  // A password someone else typed only opens the screen that replaces it.
  if (user.mustChangePassword) {
    return isApi ? new Response(JSON.stringify({ error: 'Choose a new password first' }), { status: 403 }) : context.redirect(`${signIn}?first=1`);
  }

  context.locals.adminUser = user;
  if (await slideSession(env.SESSIONS, token!)) context.cookies.set('admin_session', token!, adminCookie(context.request, true));
  await note(env, getAdminSupabase(env), 'admin', user.id, token!, 'seen', context.request);
  return proceed();
});
