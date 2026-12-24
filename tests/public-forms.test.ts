import { describe, expect, it } from 'vitest';
import { answerState, checkAnswers, formLive, linkOpens, mergeAnswers, stillKept, withJoin } from '../src/lib/public/forms';
import { site } from '../src/lib/public/site';

const form = (extra: any = {}) => ({
  id: 3, slug: 'jam', title: 'Jam', status: 'open', closeOn: '', limit: '', sent: [], keep: '12',
  fields: [
    { id: 'h', type: 'heading', label: 'You' },
    { id: 'name', type: 'name', label: 'Name', req: true },
    { id: 'mail', type: 'email', label: 'Email', req: true },
    { id: 'come', type: 'yesno', label: 'Coming?', req: true },
    { id: 'why', type: 'short', label: 'Why not?', req: true, when: { q: 'come', is: 'No' } },
    { id: 'size', type: 'dropdown', label: 'Size', opts: ['S', 'M'], other: false },
  ],
  ...extra,
});
const good = { name: { first: 'Ama', other: '', last: 'Owusu' }, mail: 'ama@example.com', come: 'Yes' };
const now = new Date('2026-12-24T10:00:00Z');

describe('whether a form takes answers', () => {
  it('needs to be open, in date and not full', () => {
    expect(formLive(form(), 0, now)).toBe(true);
    expect(formLive(form({ status: 'draft' }), 0, now)).toBe(false);
    expect(formLive(form({ closeOn: '2026-12-23' }), 0, now)).toBe(false);
    expect(formLive(form({ closeOn: '2026-12-24' }), 0, now)).toBe(true);
    expect(formLive(form({ limit: '2' }), 2, now)).toBe(false);
  });
});

describe('checking what someone sent', () => {
  it('keeps only answers to questions that were shown', () => {
    const r = checkAnswers(form(), { ...good, why: 'hidden', extra: 'x' });
    expect(r).toEqual({ ok: true, answers: { name: good.name, mail: good.mail, come: 'Yes' } });
  });
  it('asks for what is missing or wrong', () => {
    const r = checkAnswers(form(), { mail: 'nope', come: 'No', size: 'XL' });
    expect(r.ok).toBe(false);
    expect(Object.keys((r as any).errors).sort()).toEqual(['mail', 'name', 'size', 'why']);
  });
  it('cuts very long text and ignores the wrong kind of value', () => {
    const r = checkAnswers(form(), { ...good, mail: 'ama@example.com', size: { bad: 1 } });
    expect(r).toEqual({ ok: true, answers: { name: good.name, mail: good.mail, come: 'Yes' } });
  });
});

describe('personal links', () => {
  const f = form({ status: 'closed', sent: [{ token: 'abc123', sent: '2026-12-20' }, { token: 'old', sent: '2026-12-01' }, { token: 'off', sent: '2026-12-20', cancelled: '2026-12-21' }] });
  it('open a closed form once, for 14 days, unless cancelled', () => {
    expect(linkOpens(f, 'abc123', [], now)).toBe(true);
    expect(linkOpens(f, 'abc123', [{ form: 3, token: 'abc123' }], now)).toBe(false);
    expect(linkOpens(f, 'old', [], now)).toBe(false);
    expect(linkOpens(f, 'off', [], now)).toBe(false);
    expect(linkOpens(f, 'nope', [], now)).toBe(false);
  });
});

describe('keeping answers', () => {
  it('drops them once the time set after closing has passed', () => {
    const rows = [{ id: 1, form: 3, at: '2025-01-01T00:00:00Z' }];
    expect(stillKept(rows, [form({ closeOn: '2025-06-01' })], now)).toEqual([]);
    expect(stillKept(rows, [form({ closeOn: '2025-06-01', keep: '0' })], now)).toEqual(rows);
    expect(stillKept(rows, [form()], now)).toEqual(rows);
  });
  it('saves what the admin changed without losing answers that just arrived', () => {
    const stored = [{ id: 1, form: 3, read: false }, { id: 2, form: 3, read: false }, { id: 3, form: 3, read: false }];
    expect(mergeAnswers(stored, { put: [{ id: 1, form: 3, read: true }], remove: [2] })).toEqual([{ id: 1, form: 3, read: true }, { id: 3, form: 3, read: false }]);
    expect(mergeAnswers([], { put: [{ id: 9, form: 3, read: true }], remove: [] })).toEqual([{ id: 9, form: 3, read: true }]);
  });
  it('shows each answer with its date and how long ago', () => {
    expect(answerState({ id: 1, form: 3, at: '2026-12-22T10:00:00Z', a: {}, read: false }, now)).toMatchObject({ id: 1, date: '22 Dec 2026', when: '2 days ago' });
  });
});

describe('the Join switch', () => {
  it('follows the Join form once it has been saved, and Settings before that', () => {
    const s = site([{ open: true }]);
    expect(withJoin(s, null).open).toBe(true);
    const closed = withJoin(s, [{ built: 'join', status: 'closed', closeOn: '', closedMsg: 'Back in March.' }]);
    expect([closed.open, closed.closed]).toEqual([false, 'Back in March.']);
    expect(withJoin(s, [{ built: 'join', status: 'open', closeOn: '2027-01-31', closedMsg: '' }]).close).toBe('2027-01-31');
  });
});
