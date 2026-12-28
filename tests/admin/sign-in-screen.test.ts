// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('signing in', () => {
  it('never shows the design\'s own sign-in screen over the admin', () => {
    const html = readFileSync('src/admin-ui/admin.html', 'utf8');
    expect(html).toMatch(/<div class="login" id="login" hidden>/);
    expect(html).toContain('function gate(){L.hidden=true}');
  });

  it('says who to contact without linking anywhere', () => {
    const page = readFileSync('src/pages/admin/sign-in.astro', 'utf8');
    expect(page).toContain('Contact the Super admin and they will reset it for you.');
    expect(page).not.toContain('mailto:');
  });

  it('forgets an old message, and carries the name across', async () => {
    document.body.innerHTML = `<form id="l-form"><a href="#" id="l-forgot"></a><input id="l-mail"></form>
      <form id="r-form" hidden><input id="r-mail"><p class="l-err"></p><p class="l-ok"></p><button type="button" id="r-back"></button></form>`;
    await import('../../src/scripts/admin/auth');
    const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
    const ok = document.querySelector('.l-ok')!;
    ok.classList.add('show');
    $('l-mail').value = 'ama';
    $('l-forgot').click();
    expect(ok.classList.contains('show')).toBe(false);
    expect($('r-mail').value).toBe('ama');
    ok.classList.add('show');
    $('r-mail').dispatchEvent(new Event('input', { bubbles: true }));
    expect(ok.classList.contains('show')).toBe(false);
  });
});
