import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The design's styles only stack the rows on narrow screens when these are there.
describe('the People list', () => {
  const page = readFileSync('src/pages/admin/settings.astro', 'utf8');
  it('uses the design\'s panel, so narrow screens stack each row', () => {
    expect(page).toContain('class="panel ppl"');
    expect(page).toContain('class="plist"');
  });
  it('gives role menus the design\'s small box', () => {
    expect(page).not.toMatch(/class="box"><select (data-role|name="role")/);
  });
});
