// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

let answer: any;
vi.mock('../../src/scripts/admin/request', () => ({ postForm: async () => answer }));

const press = async () => {
  vi.resetModules();
  document.body.innerHTML = '<form id="l-form"><input name="username" value="ama"><input name="password" value="x"><p class="l-err"></p><button class="l-btn">Sign in</button></form>';
  await import('../../src/scripts/admin/auth');
  document.getElementById('l-form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await new Promise((r) => setTimeout(r, 0));
  return document.querySelector<HTMLButtonElement>('.l-btn')!;
};

describe('the sign-in button', () => {
  beforeEach(() => { document.body.dataset.home = '#home'; });

  it('stays busy while the dashboard loads', async () => {
    answer = { status: 200, data: {} };
    const button = await press();
    expect([button.textContent, button.disabled]).toEqual(['Opening your dashboard…', true]);
  });
  it('comes back when the password is wrong', async () => {
    answer = { status: 401, data: {} };
    const button = await press();
    expect([button.textContent, button.disabled]).toEqual(['Sign in', false]);
  });
});
