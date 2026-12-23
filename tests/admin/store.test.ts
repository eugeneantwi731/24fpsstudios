import { describe, expect, it } from 'vitest';
import { saveStore } from '../../src/lib/admin/store';
import { fakeDb } from './fakes';

const db = () => fakeDb({ admin_store: [] });

describe('saved sections', () => {
  it('keeps what was saved, with a version', async () => {
    const d = db();
    expect(await saveStore(d, 'u1', 'projects', [{ id: 1 }], 0)).toEqual({ ok: true, version: 1 });
    expect(await saveStore(d, 'u1', 'projects', [{ id: 2 }], 1)).toEqual({ ok: true, version: 2 });
    expect(d.tables.admin_store).toEqual([expect.objectContaining({ key: 'projects', data: [{ id: 2 }], version: 2 })]);
  });
  it('will not overwrite a newer save from someone else', async () => {
    const d = db();
    await saveStore(d, 'u1', 'feed', [1], 0);
    expect((await saveStore(d, 'u2', 'feed', [2], 0)).ok).toBe(false);
    expect(d.tables.admin_store[0].data).toEqual([1]);
  });
  it('refuses unknown sections and anything that is not a list', async () => {
    expect((await saveStore(db(), 'u1', 'passwords', [], 0)).ok).toBe(false);
    expect((await saveStore(db(), 'u1', 'feed', { a: 1 }, 0)).ok).toBe(false);
  });
});
