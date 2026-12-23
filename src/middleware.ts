import { defineMiddleware } from 'astro:middleware';
import { getAdminSupabase } from './lib/supabase-admin';
import { adminHref, routeFor } from './lib/admin/routing';
import { resolveSession } from './lib/admin/sessions';

const PUBLIC_PAGES = ['/admin/sign-in', '/admin/invite', '/admin/reset'];
const PUBLIC_API = ['/api/admin/login', '/api/admin/logout', '/api/admin/password/request', '/api/admin/password/set'];

const clean = (path: string) => path.replace(/\/+$/, '') || '/';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname, hostname, search } = context.url;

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
  return proceed();
});
