import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appFile, externalise } from '../src/lib/app-files';

const big = 'x'.repeat(3000);
const names = (html: string) => [...html.matchAll(/\/api\/app\/([\w.]+)/g)].map((m) => m[1]);

describe('design and code are sent as files the browser keeps', () => {
  it('moves large scripts and styles out, keeping their order and contents', () => {
    const out = externalise(`<head><style>a{}/*${big}*/</style></head><body><script>var a="<style>not one</style>${big}"</script><script>var small=1</script></body>`, '/api/app/');
    const [css, js] = names(out);
    expect(out.indexOf(css)).toBeLessThan(out.indexOf(js));
    expect(out).toContain('var small=1');
    expect(out).not.toContain(big);
    expect(appFile(css)!.body).toBe(`a{}/*${big}*/`);
    expect(appFile(js)!.body).toBe(`var a="<style>not one</style>${big}"`);
    expect(appFile(js)!.type).toContain('javascript');
  });

  it('leaves what changes from person to person in the page', () => {
    const page = `<script>/*DATA*/${big}</script><script type="application/json">/*CREW*/${big}</script><!-- <script>${big}</script> -->`;
    expect(externalise(page, '/api/app/')).toBe(page);
  });

  it('gives a changed file a new name, so an old copy is never used', () => {
    const name = (c: string) => names(externalise(`<script>${c}${big}</script>`, '/api/app/'))[0];
    expect(name('a')).not.toBe(name('b'));
    expect(name('a')).toBe(name('a'));
  });

  it('shrinks the real pages to a fraction of their size', () => {
    for (const file of ['src/crew-ui/crew.html', 'src/admin-ui/admin.html']) {
      const whole = readFileSync(file, 'utf8');
      expect(externalise(whole, '/api/app/').length, file).toBeLessThan(whole.length / 4);
    }
  });
});
