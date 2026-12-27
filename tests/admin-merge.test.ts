import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const merge = new Function(`${readFileSync('src/admin-ui/refresh.js', 'utf8')};return mergeLists`)();
const a = { id: 1, t: 'a' }, b = { id: 2, t: 'b' };

describe('saving when the section moved on', () => {
  it('keeps what arrived and what this screen added', () => {
    const arrived = { id: 3, t: 'from the website' }, mine = { id: 4, t: 'sent here' };
    expect(merge([a], [mine, a], [arrived, a])).toEqual([mine, arrived, a]);
  });
  it('keeps changes to different items, and deletions', () => {
    expect(merge([a, b], [{ ...a, t: 'mine' }, b], [a, { ...b, t: 'theirs' }])).toEqual([{ ...a, t: 'mine' }, { ...b, t: 'theirs' }]);
    expect(merge([a, b], [b], [a, b])).toEqual([b]);
  });
  it('gives up when both changed the same item', () => {
    expect(merge([a], [{ ...a, t: 'mine' }], [{ ...a, t: 'theirs' }])).toBe(null);
    expect(merge([a], [], [{ ...a, t: 'theirs' }])).toBe(null);
    expect(merge([a], [{ ...a, t: 'mine' }], [])).toBe(null);
  });
  it('merges plain lists of words, and leaves lists without ids alone', () => {
    expect(merge(['x'], ['x', 'y'], ['x', 'z'])).toEqual(['x', 'z', 'y']);
    expect(merge([{ t: 1 }], [{ t: 2 }], [{ t: 3 }])).toBe(null);
  });
});

describe('new mail on an open page', () => {
  const run = async (compose: boolean, news: object) => {
    const x = { list: [a], version: 1, last: JSON.stringify([a]) };
    let drawn = 0;
    await new Function('LISTS', 'busy', 'document', 'location', 'fetch', 'snap', 'replaceItems', 'msDraw', 'waitDraw', 'drawTotals',
      `${readFileSync('src/admin-ui/refresh.js', 'utf8')};return watchMail()`)(
      { messages: x }, false, { hidden: false, querySelector: () => (compose ? {} : null) }, { pathname: '/' },
      async () => ({ ok: true, json: async () => news }),
      (l: unknown) => JSON.stringify(l), (l: unknown[], n: unknown[]) => l.splice(0, l.length, ...n), () => drawn++, () => {}, () => {});
    return { ...x, drawn };
  };
  it('shows it without a reload', async () => {
    expect(await run(false, { version: 2, data: [b, a] })).toMatchObject({ list: [b, a], version: 2, drawn: 1 });
  });
  it('leaves the screen alone when nothing came, or while mail is being written', async () => {
    expect((await run(false, {})).drawn).toBe(0);
    expect((await run(true, { version: 2, data: [b] })).drawn).toBe(0);
  });
});
