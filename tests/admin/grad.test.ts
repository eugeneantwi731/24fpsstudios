import { describe, expect, it } from 'vitest';
import { setGrad } from '../../src/lib/admin/grad';
import { fakeDb } from './fakes';

const saved = (db: any) => db.tables.admin_store.find((r: any) => r.key === 'grad')?.data;

describe('graduation dates', () => {
  it('keeps one date per person, and takes it away when cleared', async () => {
    const db = fakeDb({ admin_store: [] });
    await setGrad(db, 'a', '2027-07');
    await setGrad(db, 'b', '2028-07');
    await setGrad(db, 'a', '');
    expect(saved(db)).toEqual({ b: '2028-07' });
  });
  it('ignores anything that is not a month and year', async () => {
    const db = fakeDb({ admin_store: [] });
    await setGrad(db, 'a', '2027-13');
    await setGrad(db, 'a', '?');
    expect(saved(db)).toBeUndefined();
  });
});
