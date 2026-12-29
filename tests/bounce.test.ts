// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const drag = (el: Element, from: number, to: number) => {
  const touch = (type: string, y: number) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'touches', { value: [{ clientX: 100, clientY: y }] });
    el.dispatchEvent(e);
    return e;
  };
  touch('touchstart', from);
  const moved = touch('touchmove', to);
  touch('touchend', to);
  return moved.defaultPrevented;
};

// The bounce once swallowed every drag on New message and New group.
it('leaves a list that scrolls by itself alone, and still bounces the chat', () => {
  (window as any).matchMedia = () => ({ matches: false });
  new Function(readFileSync('src/admin-ui/bounce.js', 'utf8'))();
  document.body.innerHTML = '<div class="ch-det"><div style="overflow-y:auto"><button>Ama</button></div></div><div class="ch-msgs"><p>hi</p></div>';
  const list = document.querySelector('.ch-det > div')!;
  Object.defineProperty(list, 'scrollHeight', { value: 900 });
  Object.defineProperty(list, 'clientHeight', { value: 300 });
  expect(drag(document.querySelector('button')!, 300, 250)).toBe(false);
  expect(drag(document.querySelector('p')!, 200, 260)).toBe(true);
});
