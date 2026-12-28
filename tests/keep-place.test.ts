// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const code = readFileSync('src/admin-ui/keep-place.js', 'utf8');

// A screen shaped like the apps' list screens: tabs, rows and a detail that opens on a phone.
function screen(late = 0) {
  document.body.innerHTML = `<section class="view" data-view="team"><div id="tabs"></div><div class="wrap"><div class="ap-list" id="list"></div></div></section>`;
  let tab = 'all', row = 0, ready = !late;
  const view = document.querySelector('.view')!, wrap = view.querySelector('.wrap')!;
  const draw = () => {
    view.querySelector('#tabs')!.innerHTML = ['all', 'invited'].map((k) => `<button class="ap-tab" role="tab" data-k="${k}" aria-selected="${k === tab}">${k}</button>`).join('');
    view.querySelector('#list')!.innerHTML = (ready ? [1, 2, 3] : []).map((n) => `<button class="ap-row" data-id="${n}" aria-current="${n === row}">${n}</button>`).join('');
  };
  view.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button') as HTMLElement | null;
    if (!b) return;
    if (b.dataset.k) { tab = b.dataset.k; row = 0; wrap.classList.remove('show-detail'); }
    else { row = Number(b.dataset.id); wrap.classList.add('show-detail'); }
    draw();
  });
  draw();
  // Chats come from the server after the page does.
  if (late) setTimeout(() => { ready = true; draw(); }, late);
}
const click = (s: string) => (document.querySelector(s) as HTMLElement).click();
const current = () => document.querySelector('[aria-current="true"]')?.getAttribute('data-id');

// Each load of the page gets its own listeners, as a real reload would.
function open(type: string, late = 0, wait = 3000) {
  const win: Record<string, Function> = {};
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type } as any]);
  vi.spyOn(window, 'addEventListener').mockImplementation((name: any, fn: any) => { win[name] = fn; });
  screen(late);
  new Function(code)();
  win.DOMContentLoaded?.();
  vi.advanceTimersByTime(wait);
  return win;
}

describe('refreshing keeps your place', () => {
  beforeEach(() => { vi.restoreAllMocks(); vi.useFakeTimers(); sessionStorage.clear(); location.hash = '#team'; });

  const leave = () => {
    const win = open('navigate');
    click('[data-k="invited"]');
    click('[data-id="2"]');
    win.pagehide();
  };

  it('reopens the tab and the open item after a refresh', () => {
    leave();
    open('reload');
    expect(document.querySelector('[aria-selected="true"]')!.textContent).toBe('invited');
    expect(current()).toBe('2');
    expect(document.querySelector('.wrap')!.classList.contains('show-detail')).toBe(true);
  });

  it('reopens the item even when the list takes a while to arrive', () => {
    leave();
    open('reload', 9000, 12000);
    expect(current()).toBe('2');
    expect(document.querySelector('.wrap')!.classList.contains('show-detail')).toBe(true);
  });

  it('keeps your place when refreshed again before the list has arrived', () => {
    leave();
    open('reload', 9000, 1000).pagehide();
    open('reload');
    expect(current()).toBe('2');
  });

  it('keeps the loading screen up until your place is back', () => {
    leave();
    const done = vi.fn();
    (window as any).__bootDone = done;
    open('reload', 9000, 1000);
    expect((window as any).__bootHold).toBe(true);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(11000);
    expect(done).toHaveBeenCalled();
    delete (window as any).__bootDone;
  });

  it('starts fresh when the page is opened, not refreshed', () => {
    leave();
    open('navigate');
    expect(current()).toBeUndefined();
  });

  it('ignores what was saved for another screen', () => {
    leave();
    location.hash = '#feed';
    open('reload');
    expect(current()).toBeUndefined();
  });
});

// Drawn at once, the Team screen reached for sticker code further down the page and stopped the script,
// so a refresh landed on the Dashboard whatever the address said.
it('the admin leaves the first Team drawing until the whole page script has run', () => {
  const html = readFileSync('src/admin-ui/admin.html', 'utf8');
  expect(html).not.toMatch(/^tmDraw\(\);\r?$/m);
  expect(html).toContain('queueMicrotask(tmDraw);');
});
