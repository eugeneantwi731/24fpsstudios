import { describe, expect, it } from 'vitest';
import { allowed, read, unfurl } from '../../src/lib/crew/unfurl';

const page = (body: string, headers: Record<string, string> = { 'content-type': 'text/html' }, status = 200) => new Response(body, { status, headers });

describe('link previews', () => {
  it('opens only ordinary public addresses', () => {
    expect(allowed('https://example.com/a')).toBeTruthy();
    for (const bad of ['ftp://example.com', 'javascript:alert(1)', 'http://localhost/', 'http://127.0.0.1/', 'http://[::1]/', 'http://2130706433/', 'https://a:b@example.com', 'https://example.com:8080', 'http://db.internal/', 'http://router']) {
      expect(allowed(bad), bad).toBeNull();
    }
  });

  it('reads the sharing details of a page', () => {
    const html = `<head><title>Plain</title><meta property="og:title" content="Tom &amp; Ama&#39;s film"><meta content='A short one' property='og:description'><meta property="og:image" content="/p.jpg"></head>`;
    expect(read(html, new URL('https://www.example.com/x'))).toEqual({ title: "Tom & Ama's film", text: 'A short one', image: 'https://www.example.com/p.jpg', site: 'example.com' });
  });

  it('does not follow a page on to somewhere private', async () => {
    const asked: string[] = [];
    const get = async (u: any) => { asked.push(String(u)); return page('', { location: 'http://127.0.0.1/secret' }, 302); };
    expect(await unfurl('https://example.com/', get as typeof fetch)).toBeNull();
    expect(asked).toEqual(['https://example.com/']);
  });

  it('leaves out anything that is not a web page', async () => {
    const get = async () => page('<title>x</title>', { 'content-type': 'application/pdf' });
    expect(await unfurl('https://example.com/a.pdf', get as typeof fetch)).toBeNull();
  });
});
