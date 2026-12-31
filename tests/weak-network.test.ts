// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

const code = readFileSync('src/admin-ui/weak-network.js', 'utf8');
function load(real: (url: any, o?: any) => Promise<any>) {
  window.fetch = real as any;
  new Function(code)();
  return window.fetch;
}

describe('a request on a weak network', () => {
  afterEach(() => vi.useRealTimers());

  it('says there is no connection in plain words', async () => {
    const fetch = load(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(fetch('/api/crew/prefs', { method: 'POST' })).rejects.toThrow('No connection. Check your internet and try again.');
  });

  it('gives up on a request that never answers', async () => {
    vi.useFakeTimers();
    const fetch = load((_u, o) => new Promise((_ok, no) => o.signal.addEventListener('abort', () => no(new DOMException('', 'AbortError')))));
    const sent = expect(fetch('/api/crew/prefs', { method: 'POST' })).rejects.toThrow(/taking too long/);
    await vi.advanceTimersByTimeAsync(60_000);
    await sent;
  });

  it('hands back a good answer, and leaves other addresses alone', async () => {
    const seen: any[] = [];
    const fetch = load((u, o) => { seen.push(o); return Promise.resolve('ok'); });
    expect(await fetch('/api/crew/prefs')).toBe('ok');
    await fetch('https://example.com/x');
    expect(seen[1]).toBeUndefined();
  });
});
