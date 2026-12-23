import { describe, expect, it } from 'vitest';
import { adminHref, routeFor } from '../../src/lib/admin/routing';

const ADMIN = 'admin.24fpsstudios.com';

describe('admin addresses', () => {
  it('serves admin sections at the root of the admin host', () => {
    expect(routeFor(ADMIN, '/')).toEqual({ kind: 'rewrite', to: '/admin' });
    expect(routeFor(ADMIN, '/team')).toEqual({ kind: 'rewrite', to: '/admin/team' });
    expect(routeFor(ADMIN, '/team/12')).toEqual({ kind: 'rewrite', to: '/admin/team/12' });
  });
  it('leaves files and API calls alone on the admin host', () => {
    expect(routeFor(ADMIN, '/images/x.png')).toEqual({ kind: 'pass' });
    expect(routeFor(ADMIN, '/_astro/a.css')).toEqual({ kind: 'pass' });
    expect(routeFor(ADMIN, '/api/admin/login')).toEqual({ kind: 'pass' });
  });
  it('sends public pages back to the main site', () => {
    expect(routeFor(ADMIN, '/about')).toEqual({ kind: 'redirect', to: 'https://24fpsstudios.com/about' });
  });
  it('drops the /admin prefix on the admin host', () => {
    expect(routeFor(ADMIN, '/admin')).toEqual({ kind: 'redirect', to: '/' });
    expect(routeFor(ADMIN, '/admin/team')).toEqual({ kind: 'redirect', to: '/team' });
  });
  it('has no admin on the main domain', () => {
    expect(routeFor('24fpsstudios.com', '/admin')).toEqual({ kind: 'notFound' });
    expect(routeFor('www.24fpsstudios.com', '/api/admin/login')).toEqual({ kind: 'notFound' });
    expect(routeFor('24fpsstudios.com', '/team')).toEqual({ kind: 'pass' });
  });
  it('keeps /admin on localhost and preview links', () => {
    expect(routeFor('localhost', '/admin/team')).toEqual({ kind: 'pass' });
  });
  it('builds links for the host it is on', () => {
    expect(adminHref(ADMIN, '/team')).toBe('/team');
    expect(adminHref('localhost', '/team')).toBe('/admin/team');
    expect(adminHref('localhost', '/')).toBe('/admin');
  });
});
