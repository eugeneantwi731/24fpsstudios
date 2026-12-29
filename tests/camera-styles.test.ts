import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// A renamed class once left the camera a black screen and the photo editor without its send button.
it('every part of the camera and photo editor has a style', () => {
  const code = readFileSync('src/admin-ui/chat-camera.js', 'utf8');
  const css = code + readFileSync('src/admin-ui/composer.css', 'utf8');
  const made = [...code.matchAll(/el\('(?:div|p)', '(cm-[a-z-]+)/g)].map((m) => m[1]);
  expect(made).toContain('cm-page');
  expect(made).toContain('cm-foot');
  const bare = made.filter((c) => !new RegExp(`\\.${c}(?![a-z-])`).test(css));
  expect(bare).toEqual([]);
});
