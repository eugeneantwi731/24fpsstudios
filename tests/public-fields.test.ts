// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { wire } from '../src/forms-ui/fields.js';

describe('filling in a drawn form', () => {
  it('keeps what is typed and ticked, and sends on the button', () => {
    const box = document.createElement('div');
    box.innerHTML = '<input data-pv="a"><label><input type="radio" data-pv="b" value="Yes"></label><button data-pv-send>Send</button>';
    const form = { fields: [{ id: 'a', type: 'short' }, { id: 'b', type: 'choice' }] };
    let sent = 0;
    const values = wire({ box, form, R: { fmPv: {}, fsShown: () => true, fsWords: () => 0 }, draw: () => {}, note: document.createElement('p'), upload: {}, onSend: () => sent++ });
    const [text, radio] = box.querySelectorAll('input');
    text.value = 'Hello';
    text.dispatchEvent(new Event('input', { bubbles: true }));
    radio.checked = true;
    radio.dispatchEvent(new Event('input', { bubbles: true }));
    box.querySelector('button')!.click();
    expect(values()).toEqual({ a: 'Hello', b: 'Yes' });
    expect(sent).toBe(1);
  });
});
