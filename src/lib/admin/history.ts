// Every change in the admin is recorded here, and most can be undone. Each kind
// of item registers how to put its old values back.

import type { Change } from './diff';

const SECRET = /password|token|hash/i;

export interface Entry {
  userId: string;
  section: string;
  itemType: string;
  itemId: string;
  summary: string;
  changes: Change[];
  noUndoReason?: string;
}

type Apply = (db: any, itemId: string, changes: Change[]) => Promise<void>;
const undoers = new Map<string, Apply>();

export function registerUndo(itemType: string, apply: Apply): void {
  undoers.set(itemType, apply);
}

async function insert(db: any, row: Record<string, unknown>) {
  const { data, error } = await db.from('history').insert({ undone_by: null, undid: null, ...row }).select('id').single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

/** A save that changed nothing, and was not an action in itself, is not recorded. */
export async function record(db: any, e: Entry): Promise<void> {
  if (!e.changes.length && !e.noUndoReason) return;
  await insert(db, {
    user_id: e.userId,
    section: e.section,
    item_type: e.itemType,
    item_id: e.itemId,
    summary: e.summary,
    diff: e.changes.filter((c) => !SECRET.test(c.field)),
    undoable: !e.noUndoReason,
    no_undo_reason: e.noUndoReason ?? null,
  });
}

export type UndoResult = { ok: true } | { ok: false; reason: 'newer_change' | 'not_undoable' | 'already_undone' };

/** `force` goes ahead after the person has been warned about a newer change. */
export async function undo(db: any, entryId: string, actorId: string, force = false): Promise<UndoResult> {
  const { data: entry } = await db.from('history').select('*').eq('id', entryId).maybeSingle();
  const apply = entry && undoers.get(entry.item_type);
  if (!entry || !entry.undoable || !apply) return { ok: false, reason: 'not_undoable' };
  if (entry.undone_by) return { ok: false, reason: 'already_undone' };

  if (!force) {
    const { data: newer } = await db
      .from('history')
      .select('id')
      .eq('item_type', entry.item_type)
      .eq('item_id', entry.item_id)
      .is('undone_by', null)
      .is('undid', null)
      .gt('created_at', entry.created_at);
    if (newer?.length) return { ok: false, reason: 'newer_change' };
  }

  await apply(db, entry.item_id, entry.diff);

  const { data: owner } = await db.from('admin_users').select('name, username').eq('id', entry.user_id).maybeSingle();
  const whose = entry.user_id === actorId ? 'their own' : `${owner?.name || owner?.username || 'someone'}'s`;
  const id = await insert(db, {
    user_id: actorId,
    section: entry.section,
    item_type: entry.item_type,
    item_id: entry.item_id,
    summary: `undid ${whose} change: ${entry.summary}`,
    diff: entry.diff.map((c: Change) => ({ field: c.field, before: c.after, after: c.before })),
    undoable: false,
    no_undo_reason: 'This undid an earlier change.',
    undid: entry.id,
  });
  await db.from('history').update({ undone_by: id }).eq('id', entry.id);
  return { ok: true };
}
