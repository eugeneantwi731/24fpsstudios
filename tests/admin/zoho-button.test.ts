import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('src/admin-ui/admin.html', 'utf8').replace(/\r\n/g, '\n');
const source = html.slice(html.indexOf('function msActions(m){'), html.indexOf('function msDetail(m){'));
const actions = (state: string) => new Function('msConfirm', 'ME', 'esc', `${source};return msActions`)(false, { isAdmin: true }, (s: string) => s)({ state, read: true, replies: [], email: 'sam@x.test' });

describe('going from a message to Zoho Mail', () => {
  it.each(['new', 'replied', 'archived'])('offers Zoho Mail on a %s message', (state) => {
    expect(actions(state)).toContain('href="https://mail.zoho.com/" target="_blank" rel="noopener" data-ms-zoho="sam@x.test"');
  });
  it('does not offer it on spam', () => {
    expect(actions('spam')).not.toContain('data-ms-zoho');
  });
});
