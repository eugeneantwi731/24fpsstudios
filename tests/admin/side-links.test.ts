import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { adminHref } from '../../src/lib/admin/routing';

// The History link loads the page again, built from BASE. A doubled
// slash sends the live admin to a website called "settings".
describe('the History link', () => {
  const html = readFileSync('src/admin-ui/admin.html', 'utf8');
  const [, expression] = html.match(/location\.href=(BASE[^}]*)\}\)\);/)!;
  const go = (host: string, href: string) =>
    new Function('BASE', 'a', `return ${expression}`)(adminHref(host, '/').replace(/\/?$/, '/'), { getAttribute: () => href });

  it('stays on the admin', () => {
    expect(go('admin.24fpsstudios.com', '#settings')).toBe('/settings');
    expect(go('admin.24fpsstudios.com', '#history')).toBe('/history');
    expect(go('localhost', '#history')).toBe('/admin/history');
  });
});
