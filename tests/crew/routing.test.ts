import { describe, expect, it } from 'vitest';
import { routeFor } from '../../src/lib/admin/routing';

describe('the Crew address', () => {
  it('serves Crew at its root', () => {
    expect(routeFor('crew.24fpsstudios.com', '/')).toEqual({ kind: 'rewrite', to: '/crew' });
    expect(routeFor('crew.24fpsstudios.com', '/welcome')).toEqual({ kind: 'rewrite', to: '/crew/welcome' });
    expect(routeFor('crew.24fpsstudios.com', '/api/crew/signin')).toEqual({ kind: 'pass' });
  });
  it('keeps each app on its own address', () => {
    expect(routeFor('crew.24fpsstudios.com', '/admin')).toEqual({ kind: 'notFound' });
    expect(routeFor('admin.24fpsstudios.com', '/api/crew/signin')).toEqual({ kind: 'notFound' });
    expect(routeFor('24fpsstudios.com', '/crew')).toEqual({ kind: 'notFound' });
  });
});
