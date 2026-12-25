// The sections whose lists are saved whole, as the design's screens hold them.

import { recordStore } from './store-history';

export const STORE_KEYS = ['messages', 'blocked', 'projects', 'feed', 'feed-drafts', 'supporters', 'bts', 'settings', 'forms', 'form-answers', 'trash', 'classwork', 'cw-groups'];
/** Read and saved only by admins and Coordinators. */
export const CLASSROOM_KEYS = ['classwork', 'cw-groups'];

/** Scheduled classwork is live once its time has passed. Ghana keeps UTC all year. */
export function goLive(list: any[], now = new Date()): any[] {
  return list.map((c) => {
    if (c.state !== 'scheduled' || !c.sched?.date) return c;
    const t = /(\d+):(\d+) (AM|PM)/.exec(c.sched.time || '') ?? ['', '8', '00', 'AM'];
    const at = Date.parse(`${c.sched.date}T${String((Number(t[1]) % 12) + (t[3] === 'PM' ? 12 : 0)).padStart(2, '0')}:${t[2]}:00Z`);
    return at > now.getTime() ? c : { ...c, state: 'live', posted: new Date(at).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }) };
  });
}
/** Kept out of History: what strangers typed, and copies of things already deleted. */
const UNLOGGED = ['form-answers', 'trash'];


export async function saveStore(db: any, userId: string | null, key: string, data: unknown, version: number) {
  if (!STORE_KEYS.includes(key) || !Array.isArray(data)) return { ok: false as const, error: 'That cannot be saved.' };
  const { data: row, error } = await db.from('admin_store').select('version, data').eq('key', key).maybeSingle();
  if (error) throw new Error(error.message);
  if ((row?.version ?? 0) !== version) return { ok: false as const, error: 'Someone else changed this section. Their changes are now showing.' };
  const before = row?.data ?? null;
  const next = { key, data, version: version + 1, updated_by: userId, updated_at: new Date().toISOString() };
  const written = row ? await db.from('admin_store').update(next).eq('key', key) : await db.from('admin_store').insert(next);
  if (written.error) throw new Error(written.error.message);
  // The save has happened: a history hiccup must not report it as failed.
  if (userId && !UNLOGGED.includes(key)) await recordStore(db, userId, key, before, data).catch((e) => console.error('[history]', e));
  return { ok: true as const, version: next.version };
}
