import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { expect, it } from 'vitest';

// The added screens run in the same script as the designed page. A name declared twice stops all of it.
it('the admin page script still parses with the screens added', () => {
  const read = (p: string) => readFileSync(p, 'utf8');
  const html = read('src/admin-ui/admin.html');
  const own = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('/*DATA*/'))!;
  const whole = own.replace('/*DATA*/', () => `const DATA={};const STORED={};\n${read('src/admin-ui/refresh.js')}\n${read('src/admin-ui/pages.js')}`);
  expect(() => new Script(whole)).not.toThrow();
});

it('every script on the Crew page parses', () => {
  const scripts = [...readFileSync('src/crew-ui/crew.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1].replace('/*CREW*/', () => 'const CREW={};'));
  expect(scripts.length).toBeGreaterThan(0);
  for (const s of scripts) expect(() => new Script(s)).not.toThrow();
});
