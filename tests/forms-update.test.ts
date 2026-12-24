import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : '');

describe('the forms update', () => {
  it.each(['src/pages/join.astro', 'src/pages/member-form.astro'])('%s uses the design’s CLOSED stamp', (file) => {
    expect(read(file)).toContain('forms-ui/stamp.svg?raw');
  });

  it('draws banners and the stamp on form pages', () => {
    expect(read('src/forms-ui/page.js')).toContain('fsx-shut');
    expect(read('src/forms-ui/page.js')).toContain('fmBan(form)');
    expect(read('src/forms-ui/stamp.svg')).toContain('class="fsx-stamp"');
  });

  it('lets people type to search a long dropdown', () => {
    expect(read('src/forms-ui/fields.js')).toContain('data-pvcb-pick');
  });

  it('takes the “fill this in” line away once an application is sent', () => {
    expect(read('src/scripts/join.ts')).toContain(".hero__sub')!.hidden = true");
  });

  it('offers the festival form as a draft, never published by itself', () => {
    expect(read('src/admin-ui/admin.html')).toContain('{...FEST_SEED,id:');
    expect(read('src/admin-ui/admin.html')).toContain('status:"draft",responses:[]');
  });
});
