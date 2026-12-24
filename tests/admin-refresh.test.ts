import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');
const helpers = () => new Function(`${read('src/admin-ui/refresh.js')};return {replaceItems,uidOf,idOf}`)();

describe('admin updates in place', () => {
  it('swaps a list’s contents without swapping the list', () => {
    const list = [1, 2];
    const set = new Set(['a']);
    helpers().replaceItems(list, [3]);
    helpers().replaceItems(set, ['b']);
    expect(list).toEqual([3]);
    expect([...set]).toEqual(['b']);
  });

  it('keeps the same record selected when the numbering shifts', () => {
    const { uidOf, idOf } = helpers();
    const uid = uidOf([{ id: 1, uid: 'ama' }, { id: 2, uid: 'kofi' }], 2);
    expect(idOf([{ id: 1, uid: 'abena' }, { id: 2, uid: 'ama' }, { id: 3, uid: 'kofi' }], uid)).toBe(3);
    expect(idOf([], uid)).toBe(null);
  });

  it('never reloads the whole page after an action (signing out aside)', () => {
    expect(read('src/pages/admin/index.ts')).not.toContain('location.reload');
    expect(read('src/admin-ui/admin.html')).not.toContain("BASE+a.getAttribute");
  });

  it('keeps the real, unguessable link code for a profile', () => {
    expect(read('src/admin-ui/admin.html')).not.toContain('k7q2m9');
  });
});
