import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { streamPage, withLoader } from '../src/lib/stream-page';

const page = '<html><head></head><body class="a"><main></main><script>/*X*/</script><p>end</p></body></html>';

describe('streamed app pages', () => {
  it('sends the loading screen before the data is ready', async () => {
    let ready!: (s: string) => void;
    const res = streamPage(withLoader(page, 'Opening Crew', '/a.png'), '/*X*/', () => new Promise((r) => { ready = r; }));
    const read = res.body!.getReader(), words = new TextDecoder();
    const first = words.decode((await read.read()).value);
    expect(first).toContain('Opening Crew');
    expect(first).not.toContain('<p>end');
    ready('var d=1');
    expect(words.decode((await read.read()).value)).toBe('var d=1</script><p>end</p></body></html>');
  });

  it('offers another try when the data cannot be read', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const html = await streamPage(page, '/*X*/', async () => { throw new Error('down'); }).text();
    expect(html).toContain('__bootFail()');
    quiet.mockRestore();
  });

  it('finds the start of the body in both app pages', () => {
    for (const file of ['src/crew-ui/crew.html', 'src/admin-ui/admin.html']) {
      expect(withLoader(readFileSync(file, 'utf8'), 'Loading', '/a.png'), file).toContain('id="boot"');
    }
  });
});

// keep-place.js asks on the window; the document hears the event first, so the cover must wait for the window too.
it('lets the script that restores your place hold the loading screen', () => {
  expect(withLoader(page, 'Opening Crew', '/a.png')).not.toContain("document.addEventListener('DOMContentLoaded'");
});

// Two loading screens with different jobs: the logo while the app opens, the skeleton on a refresh.
it('shows the logo when the app is opened and the skeleton when it is refreshed', () => {
  const html = withLoader(page, 'Opening Crew', '/a.png');
  const script = html.match(/<script>\s*(\(function\(\)\{var box[\s\S]*?)<\/script>/)![1];
  const kind = (type: string, hash: string) => {
    const box = { dataset: {} as Record<string, string>, className: '', isConnected: true };
    new Function('document', 'location', 'sessionStorage', 'localStorage', 'performance', 'innerWidth', 'window', 'addEventListener', 'setTimeout', script)(
      { getElementById: () => box }, { hash }, { getItem: () => null }, { getItem: () => null },
      { getEntriesByType: () => [{ type }] }, 375, {}, () => {}, () => 0);
    return box.dataset.kind;
  };
  expect(kind('navigate', '#messages')).toBe('open');
  expect(kind('reload', '#messages')).toBe('list');
  expect(kind('reload', '#home')).toBe('cards');
});
