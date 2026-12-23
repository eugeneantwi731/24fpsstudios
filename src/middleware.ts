import { defineMiddleware } from 'astro:middleware';
import { getAdminSupabase } from './lib/supabase-admin';

const PUBLIC_ADMIN_PATHS = [
  '/admin',
  '/admin/',
  '/admin/setup',
  '/admin/setup/',
];

const PUBLIC_API_PATHS = [
  '/api/admin/login',
  '/api/admin/logout',
  '/api/admin/setup',
];

const ADMIN_HOST = 'admin.24fpsstudios.com';
const MAIN_HOSTS = ['24fpsstudios.com', 'www.24fpsstudios.com'];

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname, hostname, search } = context.url;

  // The subdomain root opens the admin panel (the login page forwards to the
  // dashboard when a session cookie is already present).
  if (hostname === ADMIN_HOST && pathname === '/') {
    return context.redirect('/admin');
  }

  // Admin pages on the main domain move to the subdomain. Exact hosts only, so
  // localhost and *.pages.dev previews keep serving /admin themselves.
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  if (MAIN_HOSTS.includes(hostname) && isAdminPage) {
    return context.redirect(`https://${ADMIN_HOST}${pathname}${search}`);
  }

  const isAdminRoute = pathname.startsWith('/admin') || pathname.startsWith('/api/admin');
  if (!isAdminRoute) return next();

  const isPublic =
    PUBLIC_ADMIN_PATHS.includes(pathname) ||
    PUBLIC_API_PATHS.some(p => pathname.startsWith(p));

  if (isPublic) return next();

  // ── Check session cookie ──────────────────────────────────────────────────
  const token = context.cookies.get('admin_session')?.value;

  if (!token) {
    return context.redirect('/admin');
  }

  const runtimeEnv = (context.locals as any).runtime?.env;
  const supabase = getAdminSupabase(runtimeEnv);

  const { data: session } = await supabase
    .from('admin_sessions')
    .select('*, admin_users(*)')
    .eq('token', token)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (!session || !session.admin_users) {
    context.cookies.delete('admin_session', { path: '/' });
    return context.redirect('/admin');
  }

  // Attach user to locals for use in any admin page
  context.locals.adminUser = {
    id: session.admin_users.id,
    username: session.admin_users.username,
    role: session.admin_users.role,
  };

  return next();
});