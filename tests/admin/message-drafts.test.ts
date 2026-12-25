// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('src/admin-ui/admin.html', 'utf8').replace(/\r\n/g, '\n');
const source = html.slice(html.indexOf('function msKeepDraft(){'), html.indexOf('function msText(node){'));

function type(subject: string, body: string) {
  document.body.innerHTML = `<div id="ms-compose"><input id="ms-sub" value="${subject}"><div id="ms-msg">${body}</div></div>`;
  Object.defineProperty(document.getElementById('ms-msg'), 'innerText', { get() { return this.textContent; } });
  const message: any = { id: 1, name: 'Sam Lee', subject: 'Hi there', draft: null };
  new Function('MSGS', 'msSel', 'ME', `${source};msKeepDraft()`)([message], 1, { first: 'Ama' });
  return message.draft;
}

describe('message replies', () => {
  it('keeps what was typed as a draft', () => {
    expect(type('Re: Hi there', '<p>Hi Sam,</p><p>Thanks</p><p>Ama</p>')).toMatchObject({ sub: 'Re: Hi there' });
    expect(type('Another subject', '<p>Hi Sam,</p><p>Ama</p>')).toMatchObject({ sub: 'Another subject' });
  });
  it('keeps no draft for an untouched reply', () => {
    expect(type('Re: Hi there', '<p>Hi Sam,</p><p><br></p><p>Ama</p>')).toBeNull();
  });
  it('saves while typing, and reads the text from the page so line breaks survive', () => {
    expect(html).toContain('msDet.addEventListener("input"');
    expect(html).toContain('API.mail(m.email,"Re: "+m.subject,msText(body),m.id)');
  });
});
