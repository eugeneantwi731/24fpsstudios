// What someone hears about when something changes: an email, and a notification if they asked for one.

import { readRow, changeRow } from '../admin/access';
import { classroomFor } from './roster';
import { chatKey } from './chat-room';
import { current, num, recipients, type Challenge, type Person } from './classroom';
import { listAccounts, type Account } from './accounts';
import { mail, build } from './mail';
import { push } from './push';

const NOBODY = { id: '', email: '', first: '', last: '', username: '', cat: '', memberId: null } as unknown as Account;

/** Everyone in Crew, and how to reach each one by any of the names the screens use. */
export async function audience(db: any, now = new Date()) {
  const [{ people, challenges }, accounts] = await Promise.all([classroomFor(db, NOBODY, now), listAccounts(db)]);
  const real = people.filter((p) => p.uid);
  const find = (id: string | number) => real.find((p) => p.uid === id || chatKey(p) === id || `m${num(p.uid)}` === id || num(p.uid) === id);
  const accountOf = (p?: Person) => p && accounts.find((a) => !a.off && (a.memberId === p.uid || a.id === p.uid));
  return { people: real, challenges, accounts, find, accountOf };
}
export type Audience = Awaited<ReturnType<typeof audience>>;

const PUSH_KEY: Record<string, string> = {
  challenge: 'challenges', due: 'deadlines', feedback: 'feedback', again: 'feedback', announcement: 'announcements', 'ann-comment': 'anncomments',
  chat: 'chat', 'work-in': 'work', 'prod-added': 'prod', 'prod-task': 'prod', 'prod-due': 'prod', 'prod-review': 'prod', 'prod-back': 'prod', 'prod-ok': 'prod',
  'prod-lead': 'prod', 'dues-receipt': 'dues', 'dues-remind': 'dues', 'dues-claim': 'dues', 'dues-declined': 'dues', 'dues-cash': 'dues', 'grad-soon': 'grad',
};

export async function tell(env: any, db: any, who: Audience, id: string | number | undefined, kind: string, data: Record<string, any>) {
  const person = id === undefined ? undefined : who.find(id);
  const account = who.accountOf(person);
  if (!person || !account) return;
  const first = account.first || person.name.split(' ')[0];
  const made = build(kind, { first, ...data });
  await Promise.all([
    mail(env, kind, { email: account.email, first, account }, data),
    account.prefs?.push?.[PUSH_KEY[kind]] ? push(env, db, account.id, { title: made.subject, url: `/#${kind.startsWith('dues') ? 'dues' : kind.startsWith('prod') ? 'productions' : kind === 'chat' ? 'messages' : kind.startsWith('ann') || kind === 'grad-soon' ? 'home' : 'classroom'}` }) : undefined,
  ]);
}

/** True the first time only, so nothing is ever sent twice. */
export async function once(db: any, id: string, now = Date.now()): Promise<boolean> {
  let first = false;
  await changeRow(db, 'mailed', (all: Record<string, number> | undefined) => {
    first = !(all ?? {})[id];
    if (!first) return all!;
    // Old entries are forgotten after a year.
    return { ...Object.fromEntries(Object.entries(all ?? {}).filter(([, at]) => now - at < 366 * 86_400_000)), [id]: now };
  });
  return first;
}

const nice = (date: string, time?: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) + (time ? `, ${time}` : '');
};
const plain = (html: string, max = 300) => String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export async function challengeOut(env: any, db: any, who: Audience, c: Challenge) {
  if (!await once(db, `challenge:${c.id}`)) return;
  await Promise.all(recipients(c, who.people).filter((p) => !c.exc[p.uid]).map((p) =>
    tell(env, db, who, p.uid, 'challenge', { title: c.title, due: c.due ? nice(c.due, c.dueTime) : '', brief: plain(c.brief) })));
}

export async function afterClass(env: any, db: any, before: Challenge | undefined, after: Challenge | undefined, now = new Date()) {
  if (!after || after.del) return;
  const who = await audience(db, now);
  const was = before ? current(before, now).state : 'draft', is = current(after, now).state;
  if (is === 'live' && was !== 'live' && was !== 'closed') await challengeOut(env, db, who, after);
  for (const sub of after.subs) {
    const old = before?.subs.find((s) => s.id === sub.id);
    if (!old) continue;
    const fresh = sub.fb.slice(old.fb.length).filter((f) => !f.member);
    const again = sub.st === 'again' && old.st !== 'again';
    if (!fresh.length && !again) continue;
    await tell(env, db, who, sub.m, again ? 'again' : 'feedback', { title: after.title, by: fresh.at(-1)?.who ?? 'A coordinator', words: fresh.at(-1)?.text ?? '' });
  }
}

type Row = Record<string, any>;
export async function afterProductions(env: any, db: any, before: Row[], after: Row[], actor: string) {
  const who = await audience(db);
  const name = (key: string) => who.find(key)?.name ?? String(key ?? '').replace(/^s:/, '');
  const coords = who.people.filter((p) => p.staff).map(chatKey);
  const jobs: Promise<unknown>[] = [];
  const say = (to: string, kind: string, data: Row) => { if (to && to !== actor) jobs.push(tell(env, db, who, to, kind, data)); };
  for (const p of after) {
    const oldP = before.find((x) => x.id === p.id);
    for (const d of p.depts) {
      const oldD = oldP?.depts.find((x: Row) => x.id === d.id);
      const had = new Set([oldD?.lead, ...(oldD?.members ?? [])]);
      const base = { prod: p.name, dept: d.name, by: name(actor) };
      for (const key of new Set<string>([d.lead, ...(d.members ?? [])])) if (key && !had.has(key)) say(key, 'prod-added', { ...base, lead: d.lead ? name(d.lead) : '', due: p.due ? nice(p.due) : '' });
      for (const t of d.tasks ?? []) {
        const o = oldD?.tasks?.find((x: Row) => x.id === t.id);
        const data = { ...base, task: t.t, due: t.due ? nice(t.due) : '' };
        if (t.who && (!o || o.who !== t.who)) say(t.who, 'prod-task', data);
        if (o && o.st !== 'review' && t.st === 'review') for (const to of d.lead && d.lead !== actor ? [d.lead] : coords) say(to, 'prod-review', data);
        if (o && o.st !== 'done' && t.st === 'done') say(t.who, 'prod-ok', data);
        if (t.back && JSON.stringify(t.back) !== JSON.stringify(o?.back)) say(t.who, 'prod-back', { ...data, note: t.back.note ?? '' });
      }
    }
  }
  await Promise.all(jobs);
}

/** A lead who can no longer sign in leaves their department with nobody to review. */
export async function leadGone(env: any, db: any, key: string, name: string) {
  const who = await audience(db);
  const productions: Row[] = (await readRow(db, 'productions')) ?? [];
  for (const p of productions) {
    if (p.state === 'closed') continue;
    for (const d of p.depts.filter((x: Row) => x.lead === key))
      for (const c of who.people.filter((x) => x.staff)) await tell(env, db, who, c.uid, 'prod-lead', { by: name, dept: d.name, prod: p.name });
  }
}

export const cedis = (n: number) => `GH₵${Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
export const receiptNo = (x: Row) => `24FPS-${String(x.date).slice(0, 4)}-${String(x.id).padStart(4, '0')}`;

// The same sums as the Dues screen: what one person owes for one period.
export const payers = (p: Row, people: Person[]) => people.filter((m) => !m.staff || p.who === 'all').filter((m) =>
  p.who === 'all' ? m.cat === 'student' || m.cat === 'alumni' : p.who === 'alumni' ? m.cat === 'alumni' : m.cat === 'student');
export function stillOwed(books: Row, p: Row, m: number, now = new Date()): number {
  const rate = p.custom?.[m] ?? p.amount;
  let owes = rate;
  if (p.kind === 'weekly') {
    const off = new Set(p.off ?? []), from = p.from?.[m] ?? '', today = now.toISOString().slice(0, 10);
    let weeks = 0;
    for (let d = new Date(`${p.due}T12:00:00Z`), i = 0; i < 200; i++, d.setUTCDate(d.getUTCDate() + 7)) {
      const iso = d.toISOString().slice(0, 10);
      if (iso > today || (p.end && iso > p.end)) break;
      if (!off.has(iso) && iso >= from) weeks++;
    }
    owes = rate * weeks;
  }
  const paid = books.pays.filter((x: Row) => !x.wait && !x.denied && x.pid === p.id && x.m === m).reduce((n: number, x: Row) => n + x.amount, 0);
  return Math.max(0, owes - paid);
}

export async function afterDues(env: any, db: any, before: Row, after: Row, actor: string) {
  const who = await audience(db);
  const name = (key: string) => who.find(key)?.name ?? String(key ?? '').replace(/^s:/, '');
  const period = (id: number) => after.periods.find((p: Row) => p.id === id);
  const jobs: Promise<unknown>[] = [];
  const receipt = (x: Row) => {
    const p = period(x.pid), left = p ? stillOwed(after, p, x.m) : 0;
    jobs.push(tell(env, db, who, x.m, 'dues-receipt', { by: name(x.by), receipt: receiptNo(x), period: p?.name ?? 'your', amount: cedis(x.amount), date: nice(x.date), how: [x.method, x.ref].filter(Boolean).join(' · '), owed: left ? cedis(left) : 'Nothing. You are paid up.' }));
  };
  for (const x of after.pays) {
    const o = before.pays.find((y: Row) => y.id === x.id);
    if (!o && x.wait) jobs.push(tell(env, db, who, x.m, 'dues-cash', { by: name(x.by), amount: cedis(x.amount), period: period(x.pid)?.name ?? 'dues' }));
    else if ((!o && x.amount > 0) || (o?.wait && !x.wait && !x.denied)) receipt(x);
  }
  for (const c of after.claims) {
    const o = before.claims.find((y: Row) => y.id === c.id);
    const data = { period: period(c.pid)?.name ?? 'dues', amount: cedis(c.amount) };
    if (!o && c.state === 'waiting' && after.treasurer) jobs.push(tell(env, db, who, after.treasurer, 'dues-claim', { ...data, who: name(c.m), date: nice(c.date), how: c.method, ref: c.ref }));
    if (o && o.state !== 'declined' && c.state === 'declined') jobs.push(tell(env, db, who, c.m, 'dues-declined', { ...data, by: name(c.by ?? actor), why: c.why ?? '' }));
  }
  if (before.treasurer && after.treasurer && before.treasurer !== after.treasurer) {
    const got = after.pays.filter((x: Row) => !x.wait && !x.denied).reduce((n: number, x: Row) => n + x.amount, 0);
    const spent = after.exp.filter((x: Row) => !x.st || x.st === 'ok').reduce((n: number, x: Row) => n + x.amount, 0);
    const data = { by: name(actor), from: name(before.treasurer), to: name(after.treasurer), got: cedis(got), spent: cedis(spent), bal: cedis(got - spent) };
    for (const to of [before.treasurer, after.treasurer]) jobs.push(tell(env, db, who, to, 'dues-handover', data));
  }
  await Promise.all(jobs);
}

/** A comment reaches the person who wrote the announcement and others who commented on it. */
export async function afterComment(env: any, db: any, note: Row, commenter: string) {
  const who = await audience(db);
  const comment = note.com.at(-1);
  if (!comment) return;
  const to = new Set<string>([note.by, ...note.com.map((c: Row) => c.m)].filter((u) => u !== commenter));
  await Promise.all([...to].map((u) => tell(env, db, who, u, 'ann-comment', { by: comment.who, yours: u === note.by, about: plain(note.text, 80), words: plain(comment.text, 200) })));
}
