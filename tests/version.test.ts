// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RELEASE } from '../src/lib/version';
import { GET } from '../src/pages/api/version';

const run = () => new Function(readFileSync('src/admin-ui/about.js', 'utf8'))();
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });

describe('app version', () => {
  it('serves the release now on the server, uncached', async () => {
    const res = await GET({} as any);
    expect(await res.json()).toEqual({ id: RELEASE.id });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('shows About in Settings and offers an update only when the server is newer', async () => {
    vi.useFakeTimers();
    let id = 'a';
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id })));
    (window as any).RELEASE = { ...RELEASE, id: 'a' };
    document.title = '24FPS Crew';
    document.body.innerHTML = '<section data-view="settings"></section>';
    run();
    const about = document.querySelector('.abt')!.textContent;
    expect(about).toContain('24FPS Crew');
    expect(about).toContain(`Version ${RELEASE.version}`);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(document.querySelector('.upd')).toBeNull();
    id = 'b';
    await vi.advanceTimersByTimeAsync(600_000);
    expect(document.querySelector('.upd')!.textContent).toContain('A new version is ready');
  });
});
