// Who wrote a post: their name and photo, even when it was saved under a username.

import { getAdminSupabase } from '../supabase-admin';

export type Authors = Map<string, { name: string; photo: string }>;
const low = (v: unknown) => String(v ?? '').trim().toLowerCase();

export async function authors(env: any): Promise<Authors> {
  const out: Authors = new Map();
  try {
    const db = getAdminSupabase(env);
    const [{ data: members }, { data: users }] = await Promise.all([
      db.from('members').select('name, email, photo_url').is('deleted_at', null),
      db.from('admin_users').select('name, username, email'),
    ]);
    for (const m of members ?? []) out.set(low(m.name), { name: m.name, photo: m.photo_url ?? '' });
    for (const u of users ?? []) {
      const m = (members ?? []).find((x: any) => low(x.email) && low(x.email) === low(u.email));
      const who = { name: m?.name ?? u.name ?? u.username, photo: m?.photo_url ?? '' };
      for (const key of [u.username, u.name]) if (low(key)) out.set(low(key), who);
    }
  } catch (err) {
    console.error('[authors]', err);
  }
  return out;
}

export function withAuthor<P extends { author_name?: string | null }>(post: P, map: Authors): P & { author_photo: string } {
  const found = map.get(low(post.author_name));
  return { ...post, author_name: found?.name ?? post.author_name, author_photo: found?.photo ?? '' };
}
