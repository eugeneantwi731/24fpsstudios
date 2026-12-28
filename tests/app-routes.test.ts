import { describe, expect, it, vi } from 'vitest';
import { fakeDb, fakeKv } from './admin/fakes';

vi.mock('../src/lib/supabase-admin', () => ({ getAdminSupabase: () => fakeDb({}) }));

const names = (html: string) => [...html.matchAll(/\/api\/(?:crew|admin)\/app\/(\w+\.(?:js|css))/g)].map((m) => m[1]);

// The server that sends a file may not be the one that sent the page, so it has to know every name by itself.
describe('a freshly started server has every file a page asks for', () => {
  it('for the admin, the Super admin included', async () => {
    const { adminShell } = await import('../src/pages/admin/index');
    const wanted = [adminShell(true), adminShell(false)];
    vi.resetModules();
    const route = await import('../src/pages/api/admin/app/[file]');
    for (const name of wanted) expect((await route.GET({ params: { file: name } } as any)).status, name).toBe(200);
  });

  it('for Crew, signed in or not', async () => {
    const crew = await import('../src/pages/crew/[...path]');
    const wanted = [...names(crew.crewShell(true)), ...names(crew.crewShell(false))];
    expect(wanted.length).toBeGreaterThan(4);
    vi.resetModules();
    const route = await import('../src/pages/api/crew/app/[file]');
    for (const name of wanted) {
      const res = await route.GET({ params: { file: name } } as any);
      expect(res.status, name).toBe(200);
      expect(res.headers.get('Cache-Control')).toContain('immutable');
    }
  });
});
