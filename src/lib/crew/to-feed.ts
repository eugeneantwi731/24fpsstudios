// "Put on the Feed": a member's work becomes a draft in the admin, for someone to finish and publish.

import { changeRow } from '../admin/access';
import { saveStore } from '../admin/store';
import type { Person, Viewer } from './classroom';

export async function toFeed(db: any, viewer: Viewer, id: number, subId: number, people: Person[], now = new Date()) {
  if (!viewer.staff) return { ok: false as const, error: 'Only a coordinator can do that.' };
  let who = '', title = '', already = false;
  await changeRow(db, `class:${id}`, (c: any) => {
    const sub = c?.subs?.find((s: any) => s.id === subId);
    if (!sub) return c;
    who = people.find((p) => p.uid === sub.m)?.name ?? 'A member';
    title = c.title;
    already = !!sub.shared;
    sub.shared = true;
    return c;
  });
  if (!title) return { ok: false as const, error: 'That work is not there any more.' };
  if (already) return { ok: true as const };
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: row, error } = await db.from('admin_store').select('data, version').eq('key', 'feed').maybeSingle();
    if (error) throw new Error(error.message);
    const list: any[] = row?.data ?? [];
    const post = {
      id: Math.max(now.getTime(), ...list.map((x) => (Number(x.id) || 0) + 1)), type: 'post', caption: `${who}'s take on ${title}.`,
      author: who, date: now.toISOString().slice(0, 10), status: 'draft', pin: false, images: [], source: 'site', link: '',
    };
    if ((await saveStore(db, null, 'feed', [post, ...list], row?.version ?? 0)).ok) return { ok: true as const };
  }
  return { ok: false as const, error: 'Please try again in a moment.' };
}
