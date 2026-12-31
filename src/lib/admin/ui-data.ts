// Turns database rows into the shapes the design's own script draws.

import { ago } from './applications';

const APP_STATE: Record<string, string> = { pending: 'new', reviewing: 'reviewing', approved: 'accepted', rejected: 'declined' };
const WHO: Record<string, string> = { student: 'Student', alumni: 'Alumni', 'non-student': 'Non-student' };
const EXP: Record<string, string> = { beginner: 'Beginner', 'some-experience': 'Some experience', experienced: 'Experienced' };
const HEARD: Record<string, string> = { 'word-of-mouth': 'Word of mouth', poster: 'Poster or flyer', 'social-media': 'Social media', 'friend-referral': 'Friend referral', other: 'Other' };
const COLOURS = ['pink', 'teal', 'yellow', 'purple'];

// The forms are public, so nothing typed there may become markup.
const text = (v: unknown) => String(v ?? '').replace(/</g, '‹').replace(/>/g, '›');
const attr = (v: unknown) => text(v).replace(/"/g, '”');
const web = (v: unknown) => (/^https?:\/\//i.test(String(v ?? '')) ? attr(v) : '');
const short = (at: string) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase();

function profile(p: any, i: number) {
  const words = text(p.name).split(/\s+/).filter(Boolean);
  return {
    first: words.length > 1 ? words.slice(0, -1).join(' ') : words[0] ?? '',
    last: words.length > 1 ? words.at(-1)! : '',
    nick: text(p.nickname), role: text(p.role), cat: p.category, color: COLOURS[i % 4],
    tags: (p.expertise ?? []).map(attr), email: attr(p.email), photo: web(p.photo_url),
    socials: Object.values(p.socials ?? {}).filter(Boolean).map(attr),
    program: text(p.program), bio: text(p.bio), portfolio: attr(p.portfolio), lead: [] as string[],
  };
}

export function uiData(rows: { user: { name: string; role: string; email?: string }; applications: any[]; submissions: any[]; members: any[]; history: any[] }, now = new Date()) {
  const { user } = rows;
  const apps = rows.applications.map((a, i) => ({
    id: i + 1, uid: a.id, name: text(a.full_name), ini: attr(initials(a.full_name ?? '')), c: `c-${COLOURS[i % 4]}`,
    email: attr(a.email), phone: attr(a.phone), who: WHO[a.status_type] ?? '', program: text(a.student_program || a.program || 'Not given'),
    level: text(/^\d{4}-\d\d$/.test(a.student_year) ? `${a.status_type === 'alumni' ? 'Graduated' : 'Graduating'} ${new Date(`${a.student_year}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })}` : /^20\d\d$/.test(a.student_year) ? `Class of ${a.student_year}` : a.student_year || WHO[a.status_type]), exp: EXP[a.experience] ?? '', heard: HEARD[a.heard_about] ?? '',
    skills: (a.skills ?? []).map(text), portfolio: attr(a.portfolio).replace(/^https?:\/\//i, ''),
    when: ago(a.created_at, now), date: new Date(a.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    state: APP_STATE[a.status] ?? 'new', why: text(a.why_join),
    notes: [
      ...(a.admin_notes ? [['Old admin', text(a.admin_notes), short(a.created_at)]] : []),
      ...(a.notes ?? []).map((n: any) => [text(n.by), text(n.text), short(n.at)]),
    ],
    hist: [['Applied', short(a.created_at)], ...rows.history.filter((h) => h.item_id === a.id).map((h) => [text(`${h.user_name ?? 'Someone'} ${h.summary}`), short(h.created_at)])],
  }));
  const members = rows.members.map((m, i) => ({
    id: i + 1, uid: m.id, slug: attr(m.slug), ...profile(m, i),
    shown: !m.deleted_at && m.published !== false,
    wasShown: m.was_published !== false,
    deleting: m.deleted_at ? new Date(new Date(m.deleted_at).getTime() + 30 * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null,
  }));
  const pending = rows.submissions.map((s, i) => ({
    id: `p${i + 1}`, uid: s.id, kind: 'new', when: ago(s.created_at, now), data: { ...profile(s, i), shown: true },
    token: s.edit_token || crypto.randomUUID().replace(/-/g, ''),
    ...(s.asked_at ? { asked: `on ${short(s.asked_at)}` } : s.prev ? { prev: { ...profile(s.prev, i), shown: true } } : {}),
  }));
  return {
    apps, members, pending,
    me: { isAdmin: user.role !== 'editor', name: text(user.name), first: text(user.name).split(' ')[0], role: user.role === 'editor' ? 'Editor' : 'Admin', email: attr(user.email) },
  };
}
