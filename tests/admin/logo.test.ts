import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('the logo in the narrow top bar', () => {
  it('has dark lettering, since the bar is light', () => {
    const layout = readFileSync('src/layouts/AdminLayout.astro', 'utf8');
    const src = layout.slice(layout.indexOf('class="mbar"')).match(/<img src="([^"]+)"/)![1];
    expect(readFileSync(`public${src}`, 'utf8')).toMatch(/\.fil3 \{fill:black/);
  });
});
