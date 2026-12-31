// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const code = readFileSync('src/admin-ui/back-closes.js', 'utf8');
const tick = () => new Promise((r) => setTimeout(r, 0));
let state: any, pop: () => void, pushed: number, wentBack: number;

function load(phone = true) {
  state = null; pushed = 0; wentBack = 0;
  location.hash = '#messages';
  document.body.innerHTML = '<section class="view"><div class="ch-wrap"><button class="row">Ama</button><div class="ap-detail"><button class="ad-back">All chats</button></div></div></section>';
  const wrap = document.querySelector('.ch-wrap')!;
  wrap.querySelector('.row')!.addEventListener('click', () => wrap.classList.add('show-detail'));
  wrap.querySelector('.ad-back')!.addEventListener('click', () => wrap.classList.remove('show-detail'));
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: phone } as any);
  vi.spyOn(history, 'state', 'get').mockImplementation(() => state);
  vi.spyOn(history, 'pushState').mockImplementation((s: any) => { state = s; pushed++; });
  vi.spyOn(history, 'back').mockImplementation(() => { state = null; wentBack++; });
  vi.spyOn(window, 'addEventListener').mockImplementation((name: any, fn: any) => { if (name === 'popstate') pop = fn; });
  new Function(code)();
  return wrap;
}
const click = async (s: string) => { (document.querySelector(s) as HTMLElement).click(); await tick(); };

describe('the phone back button', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('closes the open chat', async () => {
    const wrap = load();
    await click('.row');
    expect(pushed).toBe(1);
    state = null; pop(); await tick();
    expect(wrap.classList.contains('show-detail')).toBe(false);
    expect(wentBack).toBe(0);
  });

  it('takes its step away when the chat is closed on screen', async () => {
    load();
    await click('.row');
    await click('.ad-back');
    expect(wentBack).toBe(1);
  });

  it('leaves the chat alone when another screen is chosen', async () => {
    const wrap = load();
    await click('.row');
    location.hash = '#team'; state = null; pop(); await tick();
    expect(wrap.classList.contains('show-detail')).toBe(true);
  });

  it('does nothing on a wide screen', async () => {
    load(false);
    await click('.row');
    expect(pushed).toBe(0);
  });
});
