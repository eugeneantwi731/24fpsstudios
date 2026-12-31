// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { keepDraft } from '../src/scripts/join-draft';

const DAY = 86_400_000;
let filled: any[];
const open = (now = 0, typed: Record<string, any> = {}) => keepDraft({ read: () => typed, fill: (row) => filled.push(row), now: () => now });

describe('a half filled Join form', () => {
  beforeEach(() => { localStorage.clear(); filled = []; document.body.innerHTML = ''; });

  it('comes back after leaving', () => {
    open(0, { full_name: 'Ama' });
    window.dispatchEvent(new Event('pagehide'));
    open(DAY);
    expect(filled).toEqual([{ full_name: 'Ama' }]);
  });
  it('is forgotten after three days', () => {
    open(0, { full_name: 'Ama' });
    window.dispatchEvent(new Event('pagehide'));
    open(4 * DAY);
    expect(filled).toEqual([]);
  });
  it('is gone once sent', () => {
    const draft = open(0, { full_name: 'Ama' });
    window.dispatchEvent(new Event('pagehide'));
    draft.done();
    window.dispatchEvent(new Event('pagehide'));
    open(0);
    expect(filled).toEqual([]);
  });
  it('does not keep an untouched form', () => {
    open(0, { full_name: '', skills: [], consent: false });
    window.dispatchEvent(new Event('pagehide'));
    expect(localStorage.length).toBe(0);
  });
});
