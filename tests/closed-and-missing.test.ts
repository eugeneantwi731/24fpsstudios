import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : '');

describe('closed forms and missing pages', () => {
  it.each(['src/pages/join.astro', 'src/pages/member-form.astro', 'src/forms-ui/page.js'])('%s stamps CLOSED over the sticker, with no lock', (file) => {
    expect(read(file)).toMatch(/stamp/i);
    expect(read(file)).not.toContain("'lock'");
  });

  it('has the missing-frame page', () => {
    expect(read('src/pages/404.astro')).toContain('This frame is missing.');
  });

  it('lets a deleted form land on that page', () => {
    expect(read('src/pages/forms/[slug].astro')).toContain('new Response(null, { status: 404 })');
  });
});
