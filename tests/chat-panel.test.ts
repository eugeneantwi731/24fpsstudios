// The space under the chat's message box, where the keyboard would be: the add menu or the emoji panel, one at a time.
import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';
import { beforeEach, expect, test } from 'vitest';

const script = readFileSync('src/admin-ui/chat-panel.js', 'utf8');

let page: any, doc: any;
const at = (sel: string) => doc.querySelector(sel);
const shown = () => [...doc.querySelectorAll('.ch-under')].map((p: any) => (p.classList.contains('ch-tray') ? 'add' : 'emoji'));
const press = (sel: string) => at(sel).click();
function tap(sel: string, moved = 0) {
  const node = at(sel);
  node.dispatchEvent(new page.PointerEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10 }));
  node.dispatchEvent(new page.PointerEvent('pointerup', { bubbles: true, clientX: 10, clientY: 10 + moved }));
}

beforeEach(() => {
  page = new Window();
  doc = page.document;
  doc.body.innerHTML = `<div class="ch-msgs"><p id="msg">Hello</p></div>
    <div class="ch-comp" data-ch-comp="c1">
      <div class="ch-tray" hidden><button type="button" data-ch-add="doc">Document</button></div>
      <div class="cw-cbar"><button type="button" data-ch-plus aria-expanded="false">+</button>
        <div contenteditable="true" tabindex="0" data-ch-ed="c1"></div>
        <button type="button" data-ch-smile aria-expanded="false">:)</button><input type="file" data-ch-file></div>
    </div>`;
  page.chatPicker = () => Object.assign(doc.createElement('div'), { className: 'cm-pick' });
  new Function('window', 'document', 'MutationObserver', 'requestAnimationFrame', script)(
    page, doc, page.MutationObserver, (f: () => void) => f());
});

test('plus and emoji share one space under the message box', () => {
  press('[data-ch-plus]');
  expect(shown()).toEqual(['add']);
  expect(at('.ch-comp').lastElementChild.className).toContain('ch-under');
  press('[data-ch-smile]');
  expect(shown()).toEqual(['emoji']);
  expect(at('.ch-tray').hidden).toBe(true);
  press('[data-ch-plus]');
  expect(shown()).toEqual(['add']);
  expect(at('.cm-pick')).toBeNull();
});

test('pressing the same button again closes it', () => {
  press('[data-ch-smile]');
  press('[data-ch-smile]');
  expect(shown()).toEqual([]);
});

test('opening a panel puts the keyboard away, and typing puts the panel away', () => {
  at('[data-ch-ed]').focus();
  press('[data-ch-plus]');
  expect(doc.activeElement).not.toBe(at('[data-ch-ed]'));
  at('[data-ch-ed]').focus();
  expect(shown()).toEqual([]);
});

test('a tap elsewhere closes the panel and the keyboard, a scroll does not', () => {
  press('[data-ch-plus]');
  tap('#msg', 60);
  expect(shown()).toEqual(['add']);
  tap('#msg');
  expect(shown()).toEqual([]);
  at('[data-ch-ed]').focus();
  tap('#msg');
  expect(doc.activeElement).not.toBe(at('[data-ch-ed]'));
});

test('an open panel comes back when the chat redraws', async () => {
  press('[data-ch-smile]');
  const old = at('.ch-comp'), fresh = old.cloneNode(true);
  fresh.querySelector('.cm-pick').remove();
  old.replaceWith(fresh);
  await page.happyDOM.waitUntilComplete();
  expect(shown()).toEqual(['emoji']);
});

test('holding a line in the call log selects it and asks what can be done with it', () => {
  doc.body.innerHTML += '<div id="log"><div class="calls-row" data-log="5:40" data-again="5">Ama</div></div>';
  let asked: string[] = [];
  doc.addEventListener('call-rows', (e: any) => { asked = e.detail.ids; });
  at('.calls-row').dispatchEvent(new page.MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  expect(asked).toEqual(['5:40']);
  expect(at('.ch-pickbar b').textContent).toBe('1');
  expect(at('.calls-row').classList.contains('ch-picked')).toBe(true);
});

test('what is being replied to is shown with an icon for what it is', () => {
  const see = (m: any, words = '', call?: any) => Object.assign(doc.createElement('div'), { innerHTML: page.chatQuote(m, words, call) });
  const voice = see({ files: [{ n: 'Voice note 0m07s.weba' }] });
  expect(voice.textContent).toBe('Voice note 0:07');
  expect(voice.querySelector('svg')).not.toBeNull();
  const photo = see({ img: [{ src: '/a.png', n: 'a.png' }] });
  expect([photo.textContent, photo.querySelector('img').getAttribute('src')]).toEqual(['Photo', '/a.png']);
  expect(see({ files: [{ n: 'clip.mp4' }] }).textContent).toBe('Video');
  expect(see({ files: [{ n: '<b>.pdf' }] }).textContent).toBe('<b>.pdf');
  expect(see({}, 'Missed voice call', { title: 'Voice call' }).querySelector('use').getAttribute('href')).toBe('#phone');
  expect(see({}, 'Are you coming?').textContent).toBe('Are you coming?');
});
