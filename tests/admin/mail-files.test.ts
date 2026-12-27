import { describe, expect, it } from 'vitest';
import { keepFiles } from '../../src/lib/admin/mail-files';
import { addIncoming, parseAddress, replyAddress } from '../../src/lib/admin/replies';
import { fakeDb } from './fakes';

const bucket = () => { const put: any[] = []; return { put: async (key: string, data: Uint8Array) => { put.push([key, data.length]); }, kept: put }; };

describe('files on an incoming email', () => {
  it('stores what can be opened safely and skips the rest', async () => {
    const b = bucket();
    const kept = await keepFiles(b, [{ name: '../My poster.PNG', data: btoa('abc') }, { name: 'run.exe', data: btoa('x') }, { name: 'bad.pdf', data: '%%%' }]);
    expect(kept.map((f) => f.n)).toEqual(['My poster.PNG']);
    expect(kept[0].key).toMatch(/^mail\/[0-9a-f-]+\/My poster\.PNG$/);
    expect(b.kept).toEqual([[kept[0].key, 3]]);
  });
  it('shows them under the answer, even when nothing was typed', async () => {
    const m = { id: 4, at: '2026-12-25T10:00:00.000Z', name: 'Ama', replies: [] };
    const db = fakeDb({ admin_store: [{ key: 'messages', version: 1, data: [m] }] });
    const ref = parseAddress(replyAddress(m, 'r.test'))!;
    expect(await addIncoming(db, ref, { name: 'Ama', text: '', files: [{ n: 'a.pdf', key: 'mail/x/a.pdf' }] })).toBe(true);
    expect(db.tables.admin_store[0].data[0].replies[0][4]).toEqual([{ n: 'a.pdf', key: 'mail/x/a.pdf' }]);
  });
});
