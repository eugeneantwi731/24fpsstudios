import { describe, expect, it } from 'vitest';
import { saveStore } from '../../src/lib/admin/store';
import { undo } from '../../src/lib/admin/history';
import { fakeDb } from './fakes';

const db = () => fakeDb({ admin_store: [], admin_users: [{ id: 'u1', name: 'Nana' }], history: [] });
const list = (d: any) => d.tables.admin_store[0].data;

describe('history of saved sections', () => {
  it('records adding, changing and removing, by name', async () => {
    const d = db();
    await saveStore(d, 'u1', 'projects', [{ id: 1, title: 'Drift', status: 'draft' }], 0);
    expect(d.tables.history[0]).toMatchObject({ section: 'Projects', item_type: 'store', item_id: 'projects:1', summary: 'added *Drift* to Projects', user_name: 'Nana' });
    d.tables.history[0].updated_at = '2020-01-01T00:00:00Z';
    await saveStore(d, 'u1', 'projects', [{ id: 1, title: 'Drift', status: 'published' }], 1);
    expect(d.tables.history[1]).toMatchObject({ summary: 'published *Drift*', diff: [{ field: 'status', before: 'draft', after: 'published' }] });
    await saveStore(d, 'u1', 'projects', [], 2);
    expect(d.tables.history[2].summary).toBe('removed *Drift* from Projects');
  });
  it('keeps one entry while someone is still editing the same thing', async () => {
    const d = db();
    await saveStore(d, 'u1', 'feed', [{ id: 1, title: 'A' }], 0);
    await saveStore(d, 'u1', 'feed', [{ id: 1, title: 'B' }], 1);
    await saveStore(d, 'u1', 'feed', [{ id: 1, title: 'C' }], 2);
    expect(d.tables.history).toHaveLength(1);
    await saveStore(d, 'u1', 'feed', [], 3);
    expect(d.tables.history).toHaveLength(0);
  });
  it('ignores opening a message, the first supporters save and the public form', async () => {
    const d = fakeDb({ admin_store: [{ key: 'messages', version: 1, data: [{ id: 1, read: false, state: 'new' }] }], history: [] });
    await saveStore(d, 'u1', 'messages', [{ id: 1, read: true, state: 'new' }], 1);
    await saveStore(d, 'u1', 'supporters', [{ id: 1, name: 'GASA' }], 0);
    await saveStore(d, null, 'bts', [{ id: 1 }], 0);
    expect(d.tables.history).toHaveLength(0);
  });
  it('can undo a change and a removal', async () => {
    const d = db();
    await saveStore(d, 'u1', 'bts', [{ id: 1, title: 'Old' }], 0);
    d.tables.history[0].updated_at = '2020-01-01T00:00:00Z';
    await saveStore(d, 'u1', 'bts', [{ id: 1, title: 'New' }], 1);
    expect((await undo(d, d.tables.history[1].id, 'u1')).ok).toBe(true);
    expect(list(d)).toEqual([{ id: 1, title: 'Old' }]);
    await saveStore(d, 'u1', 'bts', [], 3);
    await undo(d, d.tables.history.at(-1).id, 'u1');
    expect(list(d)).toEqual([{ id: 1, title: 'Old' }]);
  });
});
