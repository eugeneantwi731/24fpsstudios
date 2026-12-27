import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const thread = new Function('esc', 'signature', 'ME', `${readFileSync('scripts/admin-mail-thread.js', 'utf8')};return mmThread`)(
  (t: string) => String(t), () => 'SIGNATURE', { name: 'Kofi', role: 'Admin' });

it('shows the files under what they sent, and our signature under what we sent', () => {
  const html = thread({ name: 'Ama', email: 'a@example.test', body: '', replies: [
    ['Kofi', 'Hello', 'Today', false, []],
    ['Ama', 'Here', 'Today', false, [{ n: 'poster.png', key: 'mail/x/poster.png' }], true],
  ] });
  expect(html).toContain('<img src="/api/admin/mail-file/mail/x/poster.png"');
  expect(html.split('SIGNATURE')).toHaveLength(2);
});
