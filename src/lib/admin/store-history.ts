// What changed in a list that is saved whole, written to History item by item.

import { record, registerUndo } from './history';
import type { Change } from './diff';

const SECTIONS: Record<string, string> = { messages: 'Messages', projects: 'Projects', feed: 'Feed', supporters: 'Supporters', bts: 'Behind the scenes', settings: 'Settings', forms: 'Forms' };
/** Fields that change by themselves as someone reads or types. */
const QUIET: Record<string, string[]> = { messages: ['read', 'when', 'draft', 'at', 'date', 'ini', 'prev'] };
/** Saves this close together on one thing count as one change. */
const WINDOW = 30 * 60_000;
export const WHOLE = 'item';

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const title = (x: any) => String(x?.title || x?.caption || x?.name || x?.subject || 'an item').replace(/\*/g, '').slice(0, 80);

function summarise(section: string, item: any, changes: Change[]) {
  if (section === 'Settings') return 'changed the *site details*';
  const whole = changes.find((c) => c.field === WHOLE);
  if (whole) return whole.before ? `removed *${title(item)}* from ${section}` : `added *${title(item)}* to ${section}`;
  const status = changes.find((c) => c.field === 'status');
  if (status?.after === 'published') return `published *${title(item)}*`;
  return `changed *${title(item)}* on ${section}`;
}

async function write(db: any, userId: string, section: string, itemId: string, item: any, changes: Change[]) {
  const { data } = await db.from('history').select('*').eq('item_type', 'store').eq('item_id', itemId)
    .is('undone_by', null).is('undid', null).order('created_at', { ascending: false });
  const last = data?.[0];
  const recent = last && last.user_id === userId && Date.now() - Date.parse(last.updated_at) < WINDOW;
  const removing = changes.some((c) => c.field === WHOLE && !c.after);
  const added = recent && last.diff.find((c: Change) => c.field === WHOLE && !c.before);
  // Added and taken away again before anyone saw it: nothing happened.
  if (removing && added) return db.from('history').delete().eq('id', last.id);
  if (!recent || removing || last.diff.some((c: Change) => c.field === WHOLE && !c.after)) {
    return record(db, { userId, section, itemType: 'store', itemId, summary: summarise(section, item, changes), changes });
  }
  let diff: Change[];
  if (added) diff = [{ ...added, after: item }];
  else {
    const merged = new Map<string, Change>(last.diff.map((c: Change) => [c.field, c]));
    for (const c of changes) merged.set(c.field, { ...c, before: merged.get(c.field)?.before ?? c.before });
    diff = [...merged.values()];
  }
  await db.from('history').update({ diff, summary: summarise(section, item, diff), updated_at: new Date().toISOString() }).eq('id', last.id);
}

export async function recordStore(db: any, userId: string, key: string, before: any[] | null, after: any[]) {
  const section = SECTIONS[key];
  // The first supporters save only writes down the ones the screen already had.
  if (!section || (before === null && key === 'supporters')) return;
  const old = new Map((before ?? []).map((x) => [x?.id, x]));
  for (const item of after) {
    const was = old.get(item?.id);
    old.delete(item?.id);
    const changes: Change[] = !was
      ? [{ field: WHOLE, before: null, after: item }]
      : [...new Set([...Object.keys(was), ...Object.keys(item)])]
        .filter((f) => !QUIET[key]?.includes(f) && !same(was[f], item[f]))
        .map((f) => ({ field: f, before: was[f] ?? null, after: item[f] ?? null }));
    if (changes.length) await write(db, userId, section, `${key}:${item?.id}`, item, changes);
  }
  for (const [id, was] of old) await write(db, userId, section, `${key}:${id}`, was, [{ field: WHOLE, before: was, after: null }]);
}

registerUndo('store', async (db, itemId, changes) => {
  const [key, id] = itemId.split(':');
  const { data: row } = await db.from('admin_store').select('data, version').eq('key', key).maybeSingle();
  if (!row) return;
  let list: any[] = [...row.data];
  const at = list.findIndex((x) => String(x?.id) === id);
  const whole = changes.find((c) => c.field === WHOLE);
  if (whole) {
    if (!whole.before) list = list.filter((x) => String(x?.id) !== id);
    else if (at < 0) list.push(whole.before);
  } else if (at >= 0) {
    list[at] = { ...list[at] };
    for (const c of changes) {
      if (c.before === null) delete list[at][c.field];
      else list[at][c.field] = c.before;
    }
  }
  const { error } = await db.from('admin_store').update({ data: list, version: row.version + 1, updated_at: new Date().toISOString() }).eq('key', key);
  if (error) throw new Error(error.message);
});
