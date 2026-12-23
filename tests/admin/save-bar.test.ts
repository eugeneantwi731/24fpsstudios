// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { snapshot } from '../../src/scripts/admin/save-bar';

function form() {
  document.body.innerHTML = '<form><input name="n" value="Ama"><input type="checkbox" name="c"></form>';
  return document.querySelector('form')!;
}

describe('what the save bar compares', () => {
  it('matches again when the same value is typed back', () => {
    const f = form(), input = f.querySelector('input')!, saved = snapshot(f);
    input.value = '';
    expect(snapshot(f)).not.toBe(saved);
    input.value = 'Ama';
    expect(snapshot(f)).toBe(saved);
  });
  it('counts letter case', () => {
    const f = form(), saved = snapshot(f);
    f.querySelector('input')!.value = 'ama';
    expect(snapshot(f)).not.toBe(saved);
  });
  it('sees a ticked box', () => {
    const f = form(), saved = snapshot(f);
    f.querySelector<HTMLInputElement>('[name=c]')!.checked = true;
    expect(snapshot(f)).not.toBe(saved);
  });
});
