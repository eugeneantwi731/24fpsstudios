// The Overseer's Reports tab, and arriving there from a report pressed in the chat.
import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';
import { expect, test } from 'vitest';

const script = readFileSync('src/admin-ui/overseer.js', 'utf8');
const wait = () => new Promise((r) => setTimeout(r, 30));

test('opens a report on its chat, with the message marked and the actions there', async () => {
  const page: any = new Window({ url: 'https://x.test/' }), doc = page.document;
  doc.body.innerHTML = '<aside><nav><a data-route="chat"></a></nav></aside><main><section class="view" data-view="chat"></section></main>';
  const msg = { id: 2, ts: 20, from: 'm2', who: 'Kofi', state: '', text: 'unkind', versions: [], files: [], hiddenFor: [], reacts: [], reported: true };
  const data = {
    convs: [{ id: 5, room: 'admin', name: 'Ama and Kofi', kind: 'One-to-one', msgs: [msg], members: [], people: [], last: 20, right: 'm1' }],
    reports: [{ room: 'admin', id: 9, conv: 5, msg: 2, ts: 30, note: 'rude', state: 'open', by: 'Ama', about: 'Kofi', canOff: false, isOff: false }],
  };
  const fetch = async () => ({ ok: true, json: async () => data });
  new Function('window', 'document', 'DATA', 'location', 'fetch', 'addEventListener', 'getComputedStyle', 'innerWidth', 'DOMParser', 'scrollTo', script)(
    page, doc, { mainAdmin: true, overseerOn: true }, page.location, fetch, page.addEventListener.bind(page), page.getComputedStyle.bind(page), 400, page.DOMParser, () => {});

  page.ovReport('admin', 9);
  await wait();
  expect(doc.querySelector('#ov-tabs [aria-selected="true"]').textContent).toContain('Reports');
  expect(doc.getElementById('ov-wrap').classList.contains('show-detail')).toBe(true);
  expect(doc.querySelector('.ov-report').textContent).toContain('Ama reported Kofi');
  expect(doc.querySelector('.ch-m.hit').textContent).toContain('unkind');
  expect([...doc.querySelectorAll('.ov-report button')].map((b: any) => b.textContent)).toEqual(['Dismiss', 'Remove the message']);
});
