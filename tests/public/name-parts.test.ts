// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { joinName, nameParts, splitName } from '../../src/scripts/name-parts';

describe('a full name in three boxes', () => {
  it('splits into first, other names and last', () => {
    expect(splitName('John Delali  Kofi Attah')).toEqual({ first: 'John', other: 'Delali Kofi', last: 'Attah' });
    expect(splitName('Ama Boateng')).toEqual({ first: 'Ama', other: '', last: 'Boateng' });
    expect(splitName('Kush')).toEqual({ first: 'Kush', other: '', last: '' });
    expect(splitName('')).toEqual({ first: '', other: '', last: '' });
  });

  it('joins them back without gaps', () => {
    expect(joinName(' John ', '', 'Attah')).toBe('John Attah');
  });

  it('keeps the form\'s own name box in step, so the rest of the form is unchanged', () => {
    document.body.innerHTML = '<div class="field"><label for="full-name">Full Name</label><input class="input" id="full-name" name="full_name" required value="Ama Serwaa Boateng"><span></span></div>';
    const full = document.getElementById('full-name') as HTMLInputElement;
    let heard = 0;
    full.addEventListener('input', () => heard++);
    nameParts();
    const [first, other, last] = [...document.querySelectorAll<HTMLInputElement>('.name-parts input')];
    expect([first.value, other.value, last.value]).toEqual(['Ama', 'Serwaa', 'Boateng']);
    expect([first.required, other.required, last.required, full.required, full.type]).toEqual([true, false, true, false, 'hidden']);
    last.value = 'Mensah';
    last.dispatchEvent(new Event('input', { bubbles: true }));
    expect(full.value).toBe('Ama Serwaa Mensah');
    expect(heard).toBe(1);
    expect(document.querySelector('label')!.htmlFor).toBe('first-name');
    expect(document.querySelector<HTMLElement>('.field')!.style.gridColumn).toBe('1 / -1'); // a row of its own
  });
});
