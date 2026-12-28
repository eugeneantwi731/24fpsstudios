// The label put on the whole page while the keyboard is up must not be one the chat already styles:
// it once matched the "is typing" dots, and every small icon on the page pulsed.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const more = readFileSync('src/admin-ui/more.js', 'utf8');
const pages = ['src/crew-ui/crew.html', 'src/admin-ui/admin.html'].map((f) => readFileSync(f, 'utf8'));

it('marks the page with names the chat does not style', () => {
  const marks = [...more.matchAll(/root\.classList\.(?:add|toggle)\('([\w-]+)'/g)].map((m) => m[1]);
  expect(marks.length).toBeGreaterThan(0);
  for (const mark of marks) for (const page of pages) expect(page.match(new RegExp(`(^|[},\\n])\\s*\\.${mark}(?![\\w-])`))?.[0] ?? '').toBe('');
});
