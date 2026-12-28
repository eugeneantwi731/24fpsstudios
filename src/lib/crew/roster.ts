// Who is in Classroom: the Team page plus Crew accounts still waiting for a profile,
// and which of them are coordinators.

import { changeRow, readRow, withDefaults } from '../admin/access';
import { announceView, listAnnounce } from './announce';
import { membersView } from './members';
import { booksFor, readBooks } from './dues';
import { productionsFor, readProductions } from './productions';
import { listAccounts, type Account } from './accounts';
import { listClasses, listGroups, num, view, type Challenge, type Person, type Viewer } from './classroom';

async function must(query: any) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Admins and Coordinators teach; everyone else is a member, editors included. */
export async function staffEmails(db: any): Promise<Set<string>> {
  const users = await must(db.from('admin_users').select('id, email, role'));
  const { data } = await db.from('admin_store').select('data').eq('key', 'access').maybeSingle();
  const coord = withDefaults(data?.data).coord;
  return new Set(users
    .filter((u: any) => u.email && (u.role === 'main_admin' || u.role === 'admin' || coord.includes(u.id)))
    .map((u: any) => String(u.email).toLowerCase()));
}

export async function classroomFor(db: any, account: Account, now = new Date()) {
  const [members, accounts, staff, stored] = await Promise.all([
    must(db.from('members').select('*')), listAccounts(db), staffEmails(db), listClasses(db, now),
  ]);
  const grads = (await db.from('admin_store').select('data').eq('key', 'grad').maybeSingle()).data?.data ?? {};
  const live = members.filter((m: any) => !m.deleted_at);
  // An admin wears the photo they set in the admin; without one, the one on their Team profile.
  const own = new Map<string, string>((await must(db.from('admin_users').select('email, photo_url')))
    .filter((u: any) => u.email && u.photo_url).map((u: any) => [String(u.email).toLowerCase(), u.photo_url]));
  const byMember = new Map(accounts.filter((a) => a.memberId).map((a) => [a.memberId!, a]));
  const person = (uid: string, name: string, cat: string, more: Partial<Person>, a?: Account): Person =>
    ({ uid, name, cat, uname: a?.username ?? '', email: a?.email, staff: !!a && staff.has(a.email), ...more });

  const people: Person[] = live
    .filter((m: any) => !byMember.get(m.id)?.off)
    .map((m: any) => person(m.id, m.name, m.category, { nick: m.nickname ?? '', photo: m.photo_url ?? '', grad: grads[m.id] ?? '' }, byMember.get(m.id)));
  for (const a of accounts)
    if (!a.off && a.joinedAt && !people.some((p) => byMember.get(p.uid)?.id === a.id))
      people.push(person(a.id, `${a.first} ${a.last}`.trim(), a.cat, { grad: a.grad }, a));

  // Work sent before their profile existed is filed under the account; show it as theirs.
  let text = JSON.stringify(stored);
  for (const a of accounts) if (a.memberId) text = text.split(`"${a.id}"`).join(`"${a.memberId}"`);
  const challenges: Challenge[] = JSON.parse(text);

  // Someone who has since left still has a name beside what they wrote.
  for (const p of people) if (p.staff && p.email && own.has(p.email)) p.photo = own.get(p.email);

  const known = new Set(people.map((p) => p.uid));
  for (const c of challenges)
    for (const uid of [...c.subs.map((s) => s.m), ...c.pick, ...c.disc.flatMap((d) => [d.m, ...(d.replies ?? []).map((r) => r.m)])])
      if (uid && !known.has(uid)) {
        known.add(uid);
        const was = members.find((m: any) => m.id === uid);
        people.push({ uid, name: was?.name ?? 'Former member', cat: 'former' });
      }

  const mine = byMember.size && account.memberId ? account.memberId : account.id;
  const me = people.find((p) => p.uid === mine);
  const co = staff.has(account.email), faculty = (me?.cat ?? account.cat) === 'faculty';
  const viewer: Viewer = { uid: mine, alt: account.id, co, staff: co || faculty, name: me?.name ?? `${account.first} ${account.last}`.trim() };
  if (!me) people.push({ uid: mine, name: viewer.name, cat: account.cat, uname: account.username, staff: co });
  return { viewer, people, challenges };
}

/** How the screens name a person: coordinators by name, everyone else by number. */
export const actorFor = (v: Viewer) => ({ key: v.co ? `s:${v.name}` : `m${num(v.uid)}`, num: num(v.uid), co: !!v.co });

const COLOURS = ['pink', 'teal', 'yellow', 'purple'];

/** Everything the Classroom screens hold. Other people are a name and a picture; no addresses. */
export async function screenFor(db: any, account: Account, now = new Date()) {
  const { viewer, people, challenges } = await classroomFor(db, account, now);
  // Coordinators' Members page also shows what each person does; nobody else is sent it.
  const about = viewer.co ? new Map((await must(db.from('members').select('*'))).map((m: any) => [m.id, m])) : new Map();
  const accounts = viewer.co ? await listAccounts(db) : [];
  const cards = await cardNumbers(db, people.map((p) => p.uid));
  const members = people.map((p) => {
    const m: any = about.get(p.uid);
    const account = accounts.find((a) => a.memberId === p.uid || a.id === p.uid);
    const words = p.name.trim().split(/\s+/);
    return {
      id: num(p.uid), first: words[0] ?? '', other: words.slice(1, -1).join(' '), last: words.length > 1 ? words.at(-1) : '',
      nick: '', role: m?.role ?? '', cat: p.cat, color: COLOURS[num(p.uid) % 4], tags: m?.expertise ?? [], email: viewer.co ? m?.email ?? '' : '', card: cards[p.uid], photo: p.photo ?? '', socials: [],
      program: m?.program ?? account?.program ?? '', bio: '', portfolio: '', lead: p.staff ? ['coordinator'] : [], shown: true, slug: m?.published !== false ? m?.slug ?? '' : '',
      joined: !!account?.joinedAt, crew: account?.off ? { off: new Date(account.offAt ?? now).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) } : undefined, grad: p.grad ?? '', uname: p.uname ?? '',
    };
  });
  const admin = !!(await must(db.from('admin_users').select('email'))).some((u: any) => String(u.email ?? '').toLowerCase() === account.email);
  const groups = viewer.staff ? (await listGroups(db)).map((g) => ({ id: g.id, n: g.n, ids: g.uids.filter((u) => people.some((p) => p.uid === u)).map(num) })) : [];
  const ANN = announceView(await listAnnounce(db), viewer, people);
  const NTF = (await readRow(db, `ntf:${account.id}`)) ?? { seen: {} };
  const DUES = booksFor(await readBooks(db), actorFor(viewer));
  const staff = people.filter((p) => p.staff).map((p) => [p.name, 'Coordinator', '']);
  const PJ = productionsFor(await readProductions(db), actorFor(viewer));
  return { viewer, people, admin, members, DUES, staff, PJ, ...(await membersView(db, viewer)), ...view(challenges, viewer, people, now), CW_GROUPS: groups, ANN, NTF };
}

/** The number on each ID card: given out in order the first time, then kept for good. */
async function cardNumbers(db: any, uids: string[]): Promise<Record<string, number>> {
  let map: Record<string, number> = (await readRow(db, 'cardnos')) ?? {};
  if (uids.every((uid) => map[uid])) return map;
  await changeRow(db, 'cardnos', (stored: any) => {
    // changeRow starts an empty row as a list.
    map = stored && !Array.isArray(stored) ? { ...stored } : {};
    let next = Math.max(0, ...Object.values(map)) + 1;
    for (const uid of uids) map[uid] ||= next++;
    return map;
  });
  return map;
}
