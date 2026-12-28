// The things that happen on their own: scheduled work going out, reminders, missed chat
// messages, clearing out what is past its keeping time, and a nightly copy.
// Every step is safe to run again: what was sent or cleared is not sent or cleared twice.

import { changeRow, readRow } from '../admin/access';
import { changeAnswers } from '../public/content';
import { stillKept } from '../public/forms';
import { purgeDeleted } from '../admin/team';
import { current, recipients } from './classroom';
import { listAnnounce } from './announce';
import { chatFor } from './chat';
import { chatKey, crewAutos } from './chat-room';
import { wants } from './settings';
import { audience, challengeOut, cedis, once, payers, stillOwed, tell } from './events';
import { num } from './classroom';

type Row = Record<string, any>;
const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const nice = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const must = async (query: any) => { const { data, error } = await query; if (error) throw new Error(error.message); return data ?? []; };

export async function reminders(env: any, db: any, now = new Date()) {
  const who = await audience(db, now);
  const tomorrow = iso(new Date(now.getTime() + DAY));

  // Classwork: what was scheduled, and what is due tomorrow and not in yet.
  for (const stored of who.challenges) {
    const c = current(stored, now);
    if (c.del || c.state !== 'live') continue;
    if (stored.state === 'scheduled') await challengeOut(env, db, who, c);
    for (const p of recipients(c, who.people)) {
      const due = c.ext[p.uid]?.due ?? c.due;
      if (due !== tomorrow || c.exc[p.uid] || c.subs.some((s) => s.m === p.uid)) continue;
      if (await once(db, `due:${c.id}:${p.uid}:${due}`)) await tell(env, db, who, p.uid, 'due', { title: c.title, due: `${nice(due)} at ${c.ext[p.uid]?.time ?? c.dueTime}` });
    }
  }

  // Production tasks due tomorrow that are not with a reviewer yet.
  for (const prod of ((await readRow(db, 'productions')) ?? []) as Row[]) {
    if (prod.state === 'closed') continue;
    for (const d of prod.depts) for (const t of d.tasks ?? []) {
      if (t.due !== tomorrow || !t.who || t.st === 'review' || t.st === 'done') continue;
      if (await once(db, `task:${prod.id}:${d.id}:${t.id}:${t.due}`)) await tell(env, db, who, t.who, 'prod-due', { task: t.t, dept: d.name, prod: prod.name, due: nice(t.due) });
    }
  }

  // Dues, while someone still owes and the treasurer keeps reminders on.
  const books: Row | undefined = await readRow(db, 'dues');
  if (books?.remind?.on) {
    const every = Math.max(1, Number(books.remind.every) || 7), before = Number(books.remind.before) || 0;
    const treasurer = who.find(books.treasurer)?.name ?? 'your treasurer';
    for (const p of books.periods as Row[]) {
      if (p.state === 'closed' || (Date.parse(`${p.due}T12:00:00Z`) - now.getTime()) / DAY > before) continue;
      for (const m of payers(p, who.people)) {
        const left = stillOwed(books, p, num(m.uid), now);
        if (!left || !await once(db, `dues:${p.id}:${m.uid}:${Math.floor(now.getTime() / (every * DAY))}`)) continue;
        await tell(env, db, who, m.uid, 'dues-remind', { period: p.name, amount: cedis(left), due: nice(p.due), treasurer, payInfo: books.payInfo ?? '' });
      }
    }
  }
}

/** Unread for 15 minutes, at most one email an hour (one a day for those who chose that), and only when switched on. */
export async function missedChat(env: any, db: any, now = new Date()) {
  const who = await audience(db, now);
  const autos = await crewAutos(db, who.people, (await readRow(db, 'grad')) ?? {}, now);
  const staff = who.people.filter((p) => p.staff).map(chatKey);
  for (const person of who.people) {
    const account = who.accountOf(person);
    if (!account || (!account.prefs?.emails?.chat && !account.prefs?.push?.chat)) continue;
    const me = chatKey(person);
    const view = await chatFor(db, 'crew', { key: me, manages: false, staff }, autos);
    const waiting = view.convs.filter((c: Row) => !((c.muted ?? []).includes(me) && !(c.mutedTill?.[me] <= now.getTime()))).flatMap((c: Row) => {
      const unread = (c.msgs ?? []).filter((m: Row) => m.from !== me && !m.gone && !m.sys && !(m.read ?? []).includes(me) && now.getTime() - m.ts > 15 * 60_000);
      return unread.length ? [{ c, unread }] : [];
    });
    if (!waiting.length) continue;
    const newest = Math.max(...waiting.flatMap((w) => w.unread.map((m: Row) => m.ts)));
    const span = account.prefs?.often === 'daily' ? DAY : 3_600_000;
    if (!await once(db, `chat:${account.id}:${Math.floor(now.getTime() / span)}`) || !await once(db, `chatup:${account.id}:${newest}`)) continue;
    const name = (key: string) => who.find(key)?.name ?? key.replace(/^s:/, '');
    const lines = waiting.slice(0, 5).map(({ c, unread }) => {
      const last = unread.at(-1)!, text = String(last.text ?? '').replace(/<[^>]*>/g, '').slice(0, 90);
      return `${c.kind === 'dm' ? name(last.from) : `${c.name} · ${name(last.from)}`} · ${unread.length} ${unread.length === 1 ? 'message' : 'messages'}: ${text}`;
    });
    await tell(env, db, who, person.uid, 'chat', { count: waiting.reduce((n, w) => n + w.unread.length, 0), lines });
  }
}

/** Students with a job who graduate this month or next: what each of them holds. */
export function gradJobsDue(who: any, grads: Record<string, string>, books: any, prods: any[], now = new Date()) {
  const out: { uid: string; name: string; grad: string; jobs: string[] }[] = [];
  const month = now.getUTCFullYear() * 12 + now.getUTCMonth();
  for (const person of who.people) {
    const grad = grads[person.uid];
    if (person.cat !== 'student' || !/^\d{4}-\d\d$/.test(grad ?? '')) continue;
    const away = +grad.slice(0, 4) * 12 + (+grad.slice(5, 7) - 1) - month;
    if (away < 0 || away > 1) continue;
    const holds = (key: unknown) => !!key && who.find(key)?.uid === person.uid;
    const jobs = [
      ...(holds(books?.treasurer) ? ['your treasurer'] : []),
      ...prods.filter((p) => p.state !== 'closed').flatMap((p) => p.depts.filter((d: Row) => holds(d.lead)).map((d: Row) => `the ${d.name} lead in ${p.name}`)),
      ...(person.staff ? ['a coordinator'] : []),
    ];
    if (jobs.length) out.push({ uid: person.uid, name: person.name, grad, jobs });
  }
  return out;
}

/** Once a day: coordinators hear what came in, students who have finished become alumni, old things go. */
export async function daily(env: any, db: any, now = new Date()) {
  const who = await audience(db, now);
  const forms: any[] = (await readRow(db, 'forms')) ?? [];
  const since = now.getTime() - DAY;
  for (const c of who.challenges) {
    const fresh = c.subs.filter((s) => Date.parse(s.at) > since && s.st === 'new');
    if (c.del || !fresh.length) continue;
    const names = fresh.map((s) => who.find(s.m)?.name ?? 'A member').join(' · ');
    for (const p of who.people.filter((x) => x.staff)) await tell(env, db, who, p.uid, 'work-in', { title: c.title, count: fresh.length, names });
  }

  const members = await must(db.from('members').select('*'));
  const grads: Record<string, string> = (await readRow(db, 'grad')) ?? {};
  const month = iso(now).slice(0, 7);
  for (const m of members)
    if (m.category === 'student' && grads[m.id] && grads[m.id] < month) await must(db.from('members').update({ category: 'alumni' }).eq('id', m.id));

  // A month before someone with a job graduates, each coordinator hears once.
  for (const g of gradJobsDue(who, grads, await readRow(db, 'dues'), (await readRow(db, 'productions')) ?? [], now))
    for (const c of who.people.filter((x) => x.staff && x.uid !== g.uid))
      if (await once(db, `grad:${g.uid}:${g.grad}:${c.uid}`)) await tell(env, db, who, c.uid, 'grad-soon', { name: g.name, grad: g.grad, jobs: g.jobs });

  await purgeDeleted(db, members, now);
  const yearAgo = new Date(now.getTime() - 365 * DAY).toISOString();
  for (const a of await must(db.from('join_submissions').select('id, status, reviewed_at')))
    if (a.status === 'rejected' && a.reviewed_at && a.reviewed_at < yearAgo) await must(db.from('join_submissions').delete().eq('id', a.id));
  // Form answers past their Keep answers date go, even if nobody opens the form.
  await changeAnswers(db, (rows) => { const kept = stillKept(rows, forms); return kept.length === rows.length ? null : kept; });
  await backup(env, db, now);
}

const TABLES = ['members', 'member_submissions', 'join_submissions', 'admin_store'];

/** A copy of the database in the private bucket, kept for 30 days. */
export async function backup(env: any, db: any, now = new Date()) {
  if (!env?.PRIVATE) return;
  const out: Row = {};
  for (const table of TABLES) out[table] = await must(db.from(table).select('*'));
  await env.PRIVATE.put(`backups/${iso(now)}.json`, JSON.stringify(out), { httpMetadata: { contentType: 'application/json' } });
  await env.PRIVATE.delete?.(`backups/${iso(new Date(now.getTime() - 31 * DAY))}.json`);
}

/** Runs what is due. Cheap when there is nothing to do, and only one run at a time. */
export async function runJobs(env: any, db: any, now = new Date()) {
  let todo: { daily: boolean } | null = null;
  await changeRow(db, 'jobs', (last: Row | undefined) => {
    todo = null;
    if (last && now.getTime() - (last.at ?? 0) < 14 * 60_000) return last;
    todo = { daily: last?.day !== iso(now) && now.getUTCHours() >= 6 };
    return { at: now.getTime(), day: todo.daily ? iso(now) : last?.day };
  });
  const run = todo as { daily: boolean } | null;
  if (!run) return { ran: false };
  const failed: string[] = [];
  const step = async (name: string, work: () => Promise<unknown>) => {
    try { await work(); } catch (err) { console.error(`[jobs] ${name}`, err); failed.push(name); }
  };
  await step('reminders', () => reminders(env, db, now));
  await step('chat', () => missedChat(env, db, now));
  if (run.daily) await step('daily', () => daily(env, db, now));
  return { ran: true, daily: run.daily, failed };
}
