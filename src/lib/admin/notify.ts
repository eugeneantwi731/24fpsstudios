// Emails to the people who run the admin when something arrives. Those who chose
// "as soon as they arrive" hear at once; the rest get one email in the evening.
// What has already been told is kept in admin_store, so nothing is sent twice.

import { getAdminSupabase } from '../supabase-admin';
import { wantsMail, withDefaults } from './access';
import { NO_REPLY_FROM, sendEmail } from './email';

type Kind = 'apps' | 'messages' | 'profiles' | 'answers';
interface Item { kind: Kind; text: string; at: string }
type Send = (m: { to: string; subject: string; html: string }) => Promise<{ ok: boolean; error?: string }>;

const EVENING = 18; // Accra is on UTC.
const PAGE = { apps: 'applications', messages: 'messages', profiles: 'team', answers: 'forms' } as const;

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const line = (v: unknown, max = 80) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

async function must(query: PromiseLike<{ data: any; error: any }>) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

async function arrived(db: any, since: string): Promise<Item[]> {
  const [apps, profiles, store, answers, forms] = await Promise.all([
    must(db.from('join_submissions').select('full_name, created_at').gt('created_at', since)),
    must(db.from('member_submissions').select('name, created_at').eq('status', 'pending').gt('created_at', since)),
    must(db.from('admin_store').select('data').eq('key', 'messages').maybeSingle()),
    must(db.from('admin_store').select('data').eq('key', 'form-answers').maybeSingle()),
    must(db.from('admin_store').select('data').eq('key', 'forms').maybeSingle()),
  ]);
  const titleOf = (id: number) => (forms?.data ?? []).find((f: any) => f.id === id)?.title;
  return [
    ...apps.map((a: any): Item => ({ kind: 'apps', text: `New application: ${line(a.full_name)}`, at: a.created_at })),
    ...profiles.map((p: any): Item => ({ kind: 'profiles', text: `New profile to approve: ${line(p.name)}`, at: p.created_at })),
    ...(store?.data ?? []).filter((m: any) => m.at > since && !m.sent).map((m: any): Item => ({ kind: 'messages', text: `New message from ${line(m.name)}`, at: m.at })),
    ...(store?.data ?? []).flatMap((m: any) => (m.replies ?? []).filter((r: any) => r[5] && r[6] > since).map((r: any): Item => ({ kind: 'messages', text: `${line(m.name)} replied to ${line(m.subject)}`, at: r[6] }))),
    ...(answers?.data ?? []).filter((r: any) => r.at > since).map((r: any): Item => ({ kind: 'answers', text: `New answer to ${line(titleOf(r.form))}`, at: r.at })),
  ];
}

function email(subject: string, items: Item[], base: string) {
  const list = items.map((i) => `<p style="margin:0 0 12px;font:600 15px/1.5 Arial,sans-serif;color:#1A1A1A">${esc(i.text)}<br><a href="${esc(base)}/#${PAGE[i.kind]}" style="color:#E9295D">Open it in the admin</a></p>`).join('');
  return { subject, from: NO_REPLY_FROM, html: `${list}<p style="margin:24px 0 0;font:500 12px/1.5 Arial,sans-serif;color:#6B6B73">Change these emails in the admin, under Settings, Your account.</p>` };
}

/** `changes` is something that has no new row of its own: a profile sent back after we asked. */
export async function notify(db: any, send: Send, now = new Date(), changes?: string, base = 'https://admin.24fpsstudios.com') {
  const stamp = now.toISOString();
  const evening = new Date(now);
  evening.setUTCHours(EVENING, 0, 0, 0);
  if (evening > now) evening.setUTCDate(evening.getUTCDate() - 1);
  const cutoff = evening.toISOString();

  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await must(db.from('admin_store').select('data, version').eq('key', 'notify').maybeSingle());
    const state = row?.data ?? {};
    const sinceNow: string = state.now ?? new Date(now.getTime() - 10 * 60_000).toISOString();
    const sinceDay: string = state.daily ?? new Date(evening.getTime() - 86_400_000).toISOString();
    const extra: Item[] = changes ? [{ kind: 'profiles', text: line(changes, 120), at: stamp }] : [];
    const waiting: Item[] = [...(state.extra ?? []), ...extra];
    const dayDue = sinceDay < cutoff;

    const fresh = [...(await arrived(db, sinceNow)), ...extra];
    const day = dayDue ? [...(await arrived(db, sinceDay)), ...waiting].filter((i) => i.at <= cutoff) : [];

    // Claim what is about to be sent before sending it.
    const next = {
      key: 'notify',
      data: { now: stamp, daily: dayDue ? cutoff : sinceDay, extra: dayDue ? waiting.filter((i) => i.at > cutoff) : waiting },
      version: (row?.version ?? 0) + 1,
      updated_at: stamp,
    };
    const claimed = row
      ? await must(db.from('admin_store').update(next).eq('key', 'notify').eq('version', row.version).select('version'))
      : (await db.from('admin_store').insert(next)).error ? [] : [next];
    if (!claimed?.length) continue;
    if (!fresh.length && !day.length) return;

    const people = await must(db.from('admin_users').select('id, email, role, notify_when'));
    const access = withDefaults((await must(db.from('admin_store').select('data').eq('key', 'access').maybeSingle()))?.data);
    const mails: { to: string; subject: string; html: string }[] = [];
    for (const person of people.filter((p: any) => p.email)) {
      const daily = person.notify_when === 'daily';
      const items = (daily ? day : fresh).filter((i) => wantsMail(access, person, i.kind));
      if (!items.length) continue;
      const many = `${items.length} new thing${items.length === 1 ? '' : 's'}`;
      if (daily) mails.push({ to: person.email, ...email(`Today on 24FPS: ${many}`, items, base) });
      // A burst becomes one email, so a flood of submissions cannot flood an inbox.
      else if (items.length > 5) mails.push({ to: person.email, ...email(`${many} on 24FPS`, items.slice(0, 30), base) });
      else items.forEach((i) => mails.push({ to: person.email, ...email(i.text, [i], base) }));
    }
    for (const mail of mails) {
      const result = await send(mail);
      if (!result.ok) console.error('[notify]', result.error);
    }
    return;
  }
}

/** Run it after a public submission, without making the visitor wait or fail. */
export async function notifySoon(locals: any, changes?: string) {
  const env = locals?.runtime?.env;
  const work = Promise.resolve()
    .then(() => notify(getAdminSupabase(env), (m) => sendEmail(env, m), new Date(), changes, env?.ADMIN_BASE_URL || undefined))
    .catch((e) => console.error('[notify]', e));
  if (locals?.runtime?.ctx?.waitUntil) locals.runtime.ctx.waitUntil(work);
  else await work;
}
