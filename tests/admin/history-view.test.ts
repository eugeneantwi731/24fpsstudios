import { describe, expect, it } from 'vitest';
import { historyView } from '../../src/lib/admin/history-view';

const row = (over: object) => ({ id: 'h1', created_at: '2026-12-22T15:40:00Z', user_id: 'u2', user_name: 'Kofi', section: 'Projects', item_type: 'store', item_id: 'projects:1', summary: 'changed *X* on Projects', diff: [], undoable: true, undone_by: null, undid: null, no_undo_reason: null, ...over });

describe('the History screen', () => {
  const now = new Date('2026-12-23T10:00:00Z');
  it('gives each change a day, a time, a person and somewhere to open', () => {
    const { people, entries } = historyView([row({})], 'Nana', now);
    expect(people).toEqual(['Nana', 'Kofi']);
    expect(entries[0]).toMatchObject({ id: 'h1', d: 1, t: '3:40 PM', p: 1, sec: 'Projects', what: 'changed *X* on Projects', go: '#projects', key: 'store:projects:1' });
  });
  it('shows values a person can read', () => {
    const diff = [{ field: 'still', before: null, after: 'data:image/png;base64,AAAA' }, { field: 'body', before: [{ t: 'text', html: '<p>Hi <b>you</b></p>' }], after: [] }, { field: 'item', before: null, after: { title: 'X' } }];
    expect(historyView([row({ diff })], 'Nana', now).entries[0].diff).toEqual([['Still', 'Nothing', 'A picture'], ['Body', 'Hi you', 'Nothing'], ['Item', 'Nothing', 'X']]);
  });
  it('says why something cannot be undone, or that it was', () => {
    const { entries } = historyView([row({ undoable: false, no_undo_reason: 'Sent.' }), row({ undone_by: 'h9' })], 'Nana', now);
    expect(entries[0].no).toBe('Sent.');
    expect(entries[1].undone).toBe(true);
  });
});
