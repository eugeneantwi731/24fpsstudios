// Where each request goes. The admin lives at the root of its own host; on
// localhost and preview links there is no such host, so it stays under /admin.

export const ADMIN_HOST = 'admin.24fpsstudios.com';
const CREW_HOST = 'crew.24fpsstudios.com';
const MAIN_HOSTS = ['24fpsstudios.com', 'www.24fpsstudios.com'];

export const ADMIN_SECTIONS = [
  'applications', 'messages', 'team', 'projects', 'feed', 'supporters',
  'behind-the-scenes', 'settings', 'history', 'forms', 'trash', 'drafts', 'sign-in', 'invite', 'reset',
];

export type Route =
  | { kind: 'pass' }
  | { kind: 'rewrite'; to: string }
  | { kind: 'redirect'; to: string }
  | { kind: 'notFound' };

const isUnder = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

export function routeFor(host: string, pathname: string): Route {
  if (MAIN_HOSTS.includes(host)) {
    // The website header's Sign out.
    if (pathname === '/api/crew/signout') return { kind: 'pass' };
    return ['/admin', '/api/admin', '/crew', '/api/crew'].some((base) => isUnder(pathname, base)) ? { kind: 'notFound' } : { kind: 'pass' };
  }
  if (host === CREW_HOST) {
    if (isUnder(pathname, '/admin') || isUnder(pathname, '/api/admin')) return { kind: 'notFound' };
    if (pathname.startsWith('/_') || pathname.startsWith('/api/') || isUnder(pathname, '/crew') || /\.[a-z0-9]+$/i.test(pathname)) return { kind: 'pass' };
    return { kind: 'rewrite', to: pathname === '/' ? '/crew' : `/crew${pathname}` };
  }
  if (host !== ADMIN_HOST) return { kind: 'pass' };
  if (isUnder(pathname, '/crew') || isUnder(pathname, '/api/crew')) return { kind: 'notFound' };

  if (pathname === '/') return { kind: 'rewrite', to: '/admin' };
  // Files, build assets and API calls are served as they are.
  if (pathname.startsWith('/_') || pathname.startsWith('/api/') || /\.[a-z0-9]+$/i.test(pathname)) {
    return { kind: 'pass' };
  }
  // One leading slash only: "//host" would leave the site.
  if (isUnder(pathname, '/admin')) return { kind: 'redirect', to: `/${pathname.slice('/admin'.length).replace(/^\/+/, '')}` };
  if (ADMIN_SECTIONS.includes(pathname.split('/')[1])) return { kind: 'rewrite', to: `/admin${pathname}` };
  return { kind: 'redirect', to: `https://24fpsstudios.com${pathname}` };
}

/** A link to an admin page, written for the host the reader is on. `path` starts with "/". */
export function adminHref(host: string, path: string): string {
  if (host === ADMIN_HOST) return path;
  return path === '/' ? '/admin' : `/admin${path}`;
}
