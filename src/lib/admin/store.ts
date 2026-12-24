// The sections whose lists are saved whole, as the design's screens hold them.

import { recordStore } from './store-history';

export const STORE_KEYS = ['messages', 'blocked', 'projects', 'feed', 'feed-drafts', 'supporters', 'bts', 'settings', 'forms', 'form-answers', 'trash'];
/** Kept out of History: what strangers typed, and copies of things already deleted. */
const UNLOGGED = ['form-answers', 'trash'];


export async function saveStore(db: any, userId: string | null, key: string, data: unknown, version: number) {
  if (!STORE_KEYS.includes(key) || !Array.isArray(data)) return { ok: false as const, error: 'That cannot be saved.' };
  const { data: row, error } = await db.from('admin_store').select('version, data').eq('key', key).maybeSingle();
  if (error) throw new Error(error.message);
  if ((row?.version ?? 0) !== version) return { ok: false as const, error: 'Someone else changed this section. The page will reload with their changes.' };
  const before = row?.data ?? null;
  const next = { key, data, version: version + 1, updated_by: userId, updated_at: new Date().toISOString() };
  const written = row ? await db.from('admin_store').update(next).eq('key', key) : await db.from('admin_store').insert(next);
  if (written.error) throw new Error(written.error.message);
  // The save has happened: a history hiccup must not report it as failed.
  if (userId && !UNLOGGED.includes(key)) await recordStore(db, userId, key, before, data).catch((e) => console.error('[history]', e));
  return { ok: true as const, version: next.version };
}
