import { describe, expect, it } from 'vitest';
import { booksFor, emptyBooks, mergeBooks, type Books } from '../../src/lib/crew/dues';

const co = { key: 's:Sam', num: 1, co: true };
const treas = { key: 'm9', num: 9, co: false };
const ama = { key: 'm4', num: 4, co: false };
const books = (): Books => ({
  ...emptyBooks(), treasurer: 'm9', summary: true, periods: [{ id: 1, name: 'Sem 1', amount: 50, custom: { 4: 0, 9: 10 } }],
  pays: [{ id: 1, pid: 1, m: 4, amount: 50, wait: true }, { id: 2, pid: 1, m: 9, amount: 50, ref: 'X' }],
});
const change = (b: Books, f: (n: Books) => void) => { const n = structuredClone(b); f(n); return n; };

describe('dues', () => {
  it('shows a member their own records and totals without names', () => {
    const view = booksFor(books(), ama);
    expect(view.pays[1]).toMatchObject({ m: 0, amount: 50, ref: '' });
    expect(view.periods[0].custom).toEqual({ 4: 0 });
  });
  it('lets a member claim and confirm, and nothing else', () => {
    const b = books(), base = booksFor(b, ama);
    const claim = change(base, (n) => n.claims.push({ id: 1, pid: 1, m: 4, amount: 50, state: 'waiting' }));
    expect(mergeBooks(b, base, claim, ama).ok).toBe(true);
    const yes = change(base, (n) => { delete n.pays[0].wait; n.pays[0].okAt = 1; });
    const done = mergeBooks(b, base, yes, ama);
    expect(done.ok && done.books.pays[0]).toEqual({ id: 1, pid: 1, m: 4, amount: 50, okAt: 1 });
    for (const bad of [
      change(base, (n) => { n.pays[0].amount = 500; }),
      change(base, (n) => { n.treasurer = 'm4'; }),
      change(base, (n) => n.claims.push({ id: 2, m: 9, amount: 5, state: 'waiting' })),
      change(base, (n) => n.pays.push({ id: 3, m: 4, amount: 50 })),
    ]) expect(mergeBooks(b, base, bad, ama).ok).toBe(false);
  });
  it('never removes money, and the treasurer cannot record their own payment or change who holds the books', () => {
    const b = books();
    expect(mergeBooks(b, b, change(b, (n) => { n.pays.pop(); }), co).ok).toBe(false);
    expect(mergeBooks(b, b, change(b, (n) => n.pays.push({ id: 3, m: 9, amount: 5 })), treas).ok).toBe(false);
    expect(mergeBooks(b, b, change(b, (n) => { n.treasurer = 'm4'; }), treas).ok).toBe(false);
    expect(mergeBooks(b, b, change(b, (n) => n.pays.push({ id: 3, m: 4, amount: 5 })), treas).ok).toBe(true);
  });
  it('renumbers when two people add at once, and holds a large expense for approval', () => {
    const b = { ...books(), limit: 100 };
    const next = change(b, (n) => n.pays.push({ id: 3, m: 4, amount: 5, by: 'x' }));
    const first = mergeBooks(b, b, next, treas);
    if (!first.ok) throw new Error(first.error);
    const second = mergeBooks(first.books, b, next, treas);
    expect(second.ok && second.books.pays.map((p: any) => p.id)).toEqual([1, 2, 3, 4]);
    const big = mergeBooks(b, b, change(b, (n) => n.exp.push({ id: 1, amount: 500, st: 'ok', by: 'm9' })), treas);
    expect(big.ok && big.books.exp[0].st).toBe('waiting');
  });
});
