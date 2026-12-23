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
type Allowed = (db: any, itemId: string, actorId: string) => Promise<boolean>;
const undoers = new Map<string, { apply: Apply; allowed?: Allowed }>();

/** `allowed` lets an item refuse an undo that its own rules would refuse as an edit. */
export function registerUndo(itemType: string, apply: Apply, allowed?: Allowed): void {
  undoers.set(itemType, { apply, allowed });
}

async function insert(db: any, row: Record<string, unknown>) {
  // The name is copied so history still says who, after a person is removed.
  const { data: who } = await db.from('admin_users').select('name, username').eq('id', row.user_id).maybeSingle();
  row.user_name = who?.name || who?.username || null;
  row.updated_at = new Date().toISOString();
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
  const undoer = entry && undoers.get(entry.item_type);
  if (!entry || !entry.undoable || !undoer) return { ok: false, reason: 'not_undoable' };
  if (entry.undone_by) return { ok: false, reason: 'already_undone' };

  if (undoer.allowed && !(await undoer.allowed(db, entry.item_id, actorId))) return { ok: false, reason: 'not_undoable' };

  if (!force) {
    const { data: newer } = await db
      .from('history')
      .select('diff')
      .eq('item_type', entry.item_type)
      .eq('item_id', entry.item_id)
      .is('undone_by', null)
      .is('undid', null)
      .gt('created_at', entry.created_at);
    // Only a later change to the same field would be lost.
    const fields = new Set(entry.diff.map((c: Change) => c.field));
    if (newer?.some((n: any) => n.diff.some((c: Change) => fields.has(c.field)))) return { ok: false, reason: 'newer_change' };
  }

  await undoer.apply(db, entry.item_id, entry.diff);

  const whose = entry.user_id === actorId ? 'their own' : `${entry.user_name || 'someone'}'s`;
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
