// Dues. The screens keep the books as one object; they send what it looked like
// before and after a change, and only the changes this person may make are kept.
// Money is never deleted: payments, expenses and the history only grow or get corrected.

import { changeRow, readRow } from '../admin/access';

export interface Actor { key: string; num: number; co: boolean }
type Row = Record<string, any>;
export type Books = Record<string, any>;

const KEY = 'dues';
export const emptyBooks = (): Books => ({
  treasurer: null, pay: { net: '', num: '', name: '', bank: '', acct: '', acctName: '' }, payHist: [], limit: 0, counts: [], log: [],
  payInfo: '', remind: { on: false, every: 7, before: 3 }, summary: false, periods: [], claims: [], rlog: [], pays: [], exp: [], hand: [],
});

/** Lists, and what tells one entry from another. */
const LISTS: Record<string, (x: Row) => string> = {
  periods: (x) => String(x.id), claims: (x) => String(x.id), pays: (x) => String(x.id), exp: (x) => String(x.id), log: (x) => String(x.id),
  counts: (x) => String(x.ts), rlog: (x) => `${x.m}:${x.pid}:${x.ts}`, payHist: (x) => String(x.ts), hand: (x) => String(x.ts),
};
const NUMBERED = ['periods', 'claims', 'pays', 'exp', 'log'];
const SCALARS = ['treasurer', 'pay', 'limit', 'payInfo', 'remind', 'summary'];
const TREASURER_SCALARS = ['payInfo', 'remind', 'summary'];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const max = (list: Row[]) => list.reduce((top, x) => Math.max(top, Number(x.id) || 0), 0);

export const readBooks = async (db: any): Promise<Books> => ({ ...emptyBooks(), ...((await readRow(db, KEY)) ?? {}) });

/** What this person is sent. Members see their own records, and totals without names. */
export function booksFor(books: Books, actor: Actor): Books {
  const keeper = actor.co || books.treasurer === actor.key;
  if (keeper) return actor.co ? books : { ...books, payHist: books.payHist };
  const mine = (x: Row) => x.m === actor.num;
  const nameless = (p: Row) => (mine(p) ? p : { id: p.id, pid: p.pid, m: 0, amount: p.amount, date: p.date, method: '', ref: '', by: '', fix: [], wait: p.wait, denied: p.denied ? { ts: p.denied.ts } : undefined });
  return {
    ...books,
    periods: books.periods.map((p: Row) => ({ ...p, custom: pick(p.custom, actor.num), from: pick(p.from, actor.num) })),
    claims: books.claims.filter(mine), rlog: books.rlog.filter(mine),
    pays: books.summary ? books.pays.map(nameless) : books.pays.filter(mine),
    exp: books.summary ? books.exp.filter((x: Row) => !x.st || x.st === 'ok') : [],
    log: [], counts: [], hand: [], payHist: [],
  };
}
const pick = (obj: Row | undefined, n: number) => (obj && obj[n] !== undefined ? { [n]: obj[n] } : {});

interface Change { list: string; before?: Row; after: Row }

/** Null when this person may make this change; otherwise why not. */
function refusal({ list, before, after }: Change, actor: Actor, books: Books): string | null {
  const treasurer = books.treasurer === actor.key;
  if (list === 'log') return before ? 'The history cannot be changed.' : null;
  if (list === 'payHist' || list === 'hand') return !before && actor.co ? null : 'Only coordinators can do that.';
  if (actor.co) return null;
  if (treasurer) {
    if (list === 'exp' && before && before.st !== after.st) return 'A coordinator approves expenses.';
    if (list === 'pays' && after.m === actor.num) return 'A coordinator records your own payments.';
    if (list === 'claims' && after.m === actor.num && before && before.state !== after.state) return 'A coordinator confirms your own payments.';
    return null;
  }
  if (list === 'claims') return !before && after.m === actor.num && after.state === 'waiting' && Number(after.amount) > 0 ? null : 'Only the treasurer can do that.';
  // A member answers only "did you pay this?" about their own payment.
  if (list === 'pays' && before && before.wait && before.m === actor.num) {
    const { wait: _w, ...was } = before, { wait: _x, okAt: _o, denied: _d, ...now } = after;
    return same(was, now) && (after.okAt || after.denied) ? null : 'Only the treasurer can do that.';
  }
  return 'Only the treasurer can do that.';
}

export function mergeBooks(current: Books, base: Books, next: Books, actor: Actor): { ok: true; books: Books; added: Record<string, Row[]> } | { ok: false; error: string } {
  const books: Books = structuredClone(current);
  const added: Record<string, Row[]> = {};
  const treasurer = current.treasurer === actor.key;
  for (const [list, id] of Object.entries(LISTS)) {
    const was = new Map<string, Row>((base?.[list] ?? []).map((x: Row) => [id(x), x]));
    const is: Row[] = next?.[list] ?? [];
    const kept = new Set(is.map(id));
    for (const after of is) {
      const before = was.get(id(after));
      if (before && same(before, after)) continue;
      const real = books[list].find((x: Row) => id(x) === id(after));
      const why = refusal({ list, before: before ? real ?? before : undefined, after }, actor, current);
      if (why) return { ok: false, error: why };
      if (before) {
        if (!real) continue;
        // Keep what someone else changed in the meantime; take only what this screen changed.
        for (const k of new Set([...Object.keys(before), ...Object.keys(after)]))
          if (!same(before[k], after[k])) { if (after[k] === undefined) delete real[k]; else real[k] = structuredClone(after[k]); }
        continue;
      }
      const entry = structuredClone(after);
      if (NUMBERED.includes(list) && books[list].some((x: Row) => x.id === entry.id)) entry.id = max(books[list]) + 1;
      if ('by' in entry && entry.by !== 'auto') entry.by = actor.key;
      if (list === 'exp' && !actor.co && books.limit && Number(entry.amount) > books.limit) entry.st = 'waiting';
      books[list].push(entry);
      (added[list] ??= []).push(entry);
    }
    // Only a claim can be withdrawn (the member sending a new one in its place).
    for (const [key, before] of was) {
      if (kept.has(key)) continue;
      if (list !== 'claims' || !(actor.co || treasurer || (before.m === actor.num && before.state === 'declined'))) return { ok: false, error: 'Money records are kept, never removed.' };
      books[list] = books[list].filter((x: Row) => id(x) !== key);
    }
  }
  for (const k of SCALARS) {
    if (same(base?.[k], next?.[k])) continue;
    if (!actor.co && !(treasurer && TREASURER_SCALARS.includes(k))) return { ok: false, error: 'Only coordinators can change that.' };
    books[k] = structuredClone(next[k]);
  }
  return { ok: true, books, added };
}

export async function saveBooks(db: any, base: Books, next: Books, actor: Actor) {
  let result = mergeBooks(await readBooks(db), base, next, actor);
  if (!result.ok) return result;
  await changeRow(db, KEY, (stored: Books | undefined) => {
    result = mergeBooks({ ...emptyBooks(), ...(stored ?? {}) }, base, next, actor);
    return result.ok ? result.books : stored ?? emptyBooks();
  });
  return result;
}

/** Receipt photos this person's view of the books points to. */
export const duesKeys = (books: Books): string[] =>
  books.exp.map((x: Row) => String(x.proof?.url ?? '')).filter((u: string) => u.startsWith('/api/crew/file/'))
    .map((u: string) => u.slice('/api/crew/file/'.length).split('/').map(decodeURIComponent).join('/'));
