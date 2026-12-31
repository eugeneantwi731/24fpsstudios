import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Arabic and other right to left writing', () => {
  it('lets each line of text find its own direction', () => {
    const css = readFileSync('src/styles/direction.css', 'utf8');
    for (const where of ['input', 'textarea', '[contenteditable]', '.ch-b']) expect(css).toContain(where);
    expect(css).toContain('unicode-bidi:plaintext');
  });
  it.each(['src/pages/admin/index.ts', 'src/pages/crew/[...path].ts', 'src/pages/join.astro', 'src/pages/forms/[slug].astro', 'src/pages/member-form.astro'])('%s uses it', (file) => {
    expect(readFileSync(file, 'utf8')).toContain('styles/direction.css');
  });
});
