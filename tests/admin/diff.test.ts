import { describe, expect, it } from 'vitest';
import { diff } from '../../src/lib/admin/diff';

describe('what counts as a change', () => {
  it('ignores a value typed back the same', () => expect(diff({ n: 'Ama' }, { n: 'Ama' })).toEqual([]));
  it('counts letter case', () => {
    expect(diff({ n: 'Ama' }, { n: 'ama' })).toEqual([{ field: 'n', before: 'Ama', after: 'ama' }]);
    expect(diff({ n: 'Ama' }, { n: 'Kofi' })).toHaveLength(1);
  });
  it('ignores a default that was never saved', () => expect(diff({}, { cols: 3 }, { cols: 3 })).toEqual([]));
  it('compares lists by order', () => {
    expect(diff({ t: ['a', 'b'] }, { t: ['a', 'b'] })).toEqual([]);
    expect(diff({ t: ['a', 'b'] }, { t: ['b', 'a'] })).toHaveLength(1);
  });
});
