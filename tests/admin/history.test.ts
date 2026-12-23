import { describe, expect, it } from 'vitest';
import { record, registerUndo, undo } from '../../src/lib/admin/history';
import { fakeDb } from './fakes';

registerUndo('card', async (db, itemId, changes) => {
  const patch = Object.fromEntries(changes.map((c) => [c.field, c.before]));
  await db.from('cards').update(patch).eq('id', itemId);
});

const people = () => [{ id: 'u1', name: 'Eugene', username: 'eugene' }, { id: 'u2', name: 'Kofi', username: 'kofi' }];
const entry = (changes: any, extra = {}) => ({ userId: 'u1', section: 'Supporters', itemType: 'card', itemId: 'c1', summary: 'changed the card', changes, ...extra });
const colour = (before: string, after: string) => [{ field: 'colour', before, after }];

describe('history', () => {
  it('records nothing when nothing changed', async () => {
    const db = fakeDb();
    await record(db, entry([]));
    expect(db.tables.history ?? []).toHaveLength(0);
  });
  it('never stores passwords or tokens', async () => {
    const db = fakeDb();
    await record(db, entry([{ field: 'password_hash', before: 'secret1', after: 'secret2' }, ...colour('red', 'blue')]));
    expect(JSON.stringify(db.tables.history)).not.toContain('secret');
  });
  it('puts the old value back and says who undid whose change', async () => {
    const db = fakeDb({ admin_users: people(), cards: [{ id: 'c1', colour: 'blue' }] });
    await record(db, entry(colour('red', 'blue')));
    expect(await undo(db, db.tables.history[0].id, 'u2')).toEqual({ ok: true });
    expect(db.tables.cards[0].colour).toBe('red');
    expect(db.tables.history[1]).toMatchObject({ user_id: 'u2', summary: "undid Eugene's change: changed the card", undid: db.tables.history[0].id });
  });
  it('warns before undoing under a newer change', async () => {
    const db = fakeDb({ admin_users: people(), cards: [{ id: 'c1', colour: 'green' }] });
    await record(db, entry(colour('red', 'blue')));
    await record(db, entry(colour('blue', 'green')));
    expect(await undo(db, db.tables.history[0].id, 'u1')).toEqual({ ok: false, reason: 'newer_change' });
    expect(await undo(db, db.tables.history[0].id, 'u1', true)).toEqual({ ok: true });
  });
  it('does not warn for a later note or message that changed no field', async () => {
    const db = fakeDb({ admin_users: people(), cards: [{ id: 'c1', colour: 'blue' }] });
    await record(db, entry(colour('red', 'blue')));
    await record(db, entry([], { noUndoReason: 'Notes stay.' }));
    expect(await undo(db, db.tables.history[0].id, 'u1')).toEqual({ ok: true });
  });
  it('will not undo twice, or undo what cannot be undone', async () => {
    const db = fakeDb({ admin_users: people(), cards: [{ id: 'c1', colour: 'blue' }] });
    await record(db, entry(colour('red', 'blue')));
    const { id } = db.tables.history[0];
    await undo(db, id, 'u1');
    expect(await undo(db, id, 'u1')).toEqual({ ok: false, reason: 'already_undone' });
    await record(db, entry(colour('a', 'b'), { noUndoReason: 'A reply that has been sent cannot be undone.' }));
    expect(await undo(db, db.tables.history.at(-1)!.id, 'u1')).toEqual({ ok: false, reason: 'not_undoable' });
  });
});
