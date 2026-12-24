// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formView, trusted } from '../../src/scripts/form-view';
import { nameParts } from '../../src/scripts/name-parts';

describe('showing what someone sent on the form itself', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div class="field"><input id="full-name"></div><form id="f"><div class="submit-strip"></div></form>';
  });

  it('only listens to the admin', () => {
    expect(trusted('https://admin.24fpsstudios.com', 'https://24fpsstudios.com')).toBe(true);
    expect(trusted('http://localhost:4321', 'http://localhost:4321')).toBe(true);
    expect(trusted('https://evil.example', 'https://24fpsstudios.com')).toBe(false);
  });

  it('fills the form and locks it when the admin sends the answers', () => {
    const got: any[] = [];
    const send = formView((row) => got.push(row), { view: true, framed: true, here: 'https://24fpsstudios.com' });
    send!({ origin: 'https://evil.example', data: { type: 'form-view', row: { name: 'no' } } });
    send!({ origin: 'https://admin.24fpsstudios.com', data: { type: 'form-view', row: { name: 'Ama' } } });
    expect(got).toEqual([{ name: 'Ama' }]);
    expect(document.querySelector('form')!.hasAttribute('inert')).toBe(true);
    expect(document.querySelector<HTMLElement>('.submit-strip')!.style.display).toBe('none');
  });

  it('tells the admin when it is ready to be looked at', () => {
    const said = vi.spyOn(window.parent, 'postMessage');
    const send = formView(() => {}, { view: true, framed: true, here: 'https://24fpsstudios.com' });
    send!({ origin: 'https://admin.24fpsstudios.com', data: { type: 'form-view', row: {} } });
    expect(said.mock.calls.at(-1)![0]).toEqual({ type: 'form-view-filled' });
  });

  it('does nothing on an ordinary visit', () => {
    expect(formView(() => {}, { view: false, framed: false, here: 'https://24fpsstudios.com' })).toBeNull();
    expect(document.querySelector('form')!.hasAttribute('inert')).toBe(false);
  });

  it('puts a name filled in later into the three boxes', () => {
    nameParts();
    const full = document.getElementById('full-name') as HTMLInputElement;
    full.value = 'John Delali Attah';
    full.dispatchEvent(new Event('input', { bubbles: true }));
    expect([...document.querySelectorAll<HTMLInputElement>('.name-parts input')].map((i) => i.value)).toEqual(['John', 'Delali', 'Attah']);
  });
});
