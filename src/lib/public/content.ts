// What the public site shows from the lists saved in the admin, and the contact form.

import { saveStore } from '../admin/store';
import { answerState, mergeAnswers, stillKept, withJoin } from './forms';
import { site, joinClosed, type Site } from './site';
import { getAdminSupabase } from '../supabase-admin';

/** A saved list, or null if it was never saved (or cannot be read): pages then keep what they showed before. */
export async function saved(env: any, key: string): Promise<any[] | null> {
  try {
    const { data, error } = await getAdminSupabase(env).from('admin_store').select('data').eq('key', key).maybeSingle();
    return error || !data ? null : (data.data as any[]);
  } catch {
    return null;
  }
}

const esc = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const picture = (src: unknown) => (/^(https?:\/\/|\/|data:image\/)/i.test(String(src ?? '')) ? String(src) : '');
export const webLink = (url: unknown) => (/^(https?:\/\/|\/)/i.test(String(url ?? '')) ? String(url) : '');

/** Escapes everything, then lets back only plain formatting tags and web links. */
export function safeHtml(html: unknown): string {
  return esc(String(html ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&'))
    .replace(/&lt;(\/?)(p|b|i|u|em|strong|h2|h3|ul|ol|li|blockquote|br)(?:(?!&gt;)[\s\S])*?&gt;/gi, '<$1$2>')
    .replace(/&lt;a\s(?:(?!&gt;)[\s\S])*?href=&quot;(https?:\/\/(?:(?!&quot;)\S)+)&quot;(?:(?!&gt;)[\s\S])*?&gt;([\s\S]*?)&lt;\/a&gt;/gi, '<a href="$1" target="_blank" rel="noopener">$2</a>')
    .replace(/&lt;\/?[a-z](?:(?!&gt;)[\s\S])*?&gt;/gi, '')
    // A heading with nothing in it only leaves a gap.
    .replace(/<(h2|h3)>(?:\s|<br>)*<\/\1>/gi, '');
}

export function blocksHtml(blocks: any[] = []): string {
  const figure = (i: any) => picture(i.src) && `<figure><img src="${esc(picture(i.src))}" alt="" loading="lazy">${i.cap ? `<figcaption>${esc(i.cap)}</figcaption>` : ''}</figure>`;
  const link = (url: unknown, label: unknown) => webLink(url) && `<p><a href="${esc(webLink(url))}" target="_blank" rel="noopener">${esc(label || url)}</a></p>`;
  return blocks.map((b) => {
    if (b.t === 'text') return safeHtml(b.html);
    if (b.t === 'gallery') return (b.items ?? []).map(figure).join('');
    if (b.t === 'img' || b.t === 'image') return figure(b);
    return link(b.url, b.cap || b.name);
  }).join('');
}

const published = (list: any[]) => list.filter((x) => x.status === 'published');
const slugOf = (x: any) => `${String(x.title || x.caption || x.type).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}-${x.id}`;

/** A button that opens the Join form reads Closed, in grey, while applications are closed. */
const opensJoin = (x: any) => /(^|24fpsstudios\.com)\/join\/?($|\?|#)/.test(String(x.nt?.link ?? ''));
const noticeButton = (x: any, s?: Site) => {
  if (x.type !== 'notice' || !x.nt?.label || !webLink(x.nt.link)) return '';
  if (s && opensJoin(x) && joinClosed(s)) return '<p><span class="btn-closed">Closed</span></p>';
  return `<p><a href="${esc(webLink(x.nt.link))}">${esc(x.nt.label)}</a></p>`;
};

/** The sticky note on the home page: of the notices still up, the one that ends soonest. */
export function notice(feed: any[], s: Site, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const until = (x: any) => String((x.nt?.join ? s.close : x.nt?.until) || '9999-12-31');
  const x = published(feed).filter((n) => n.type === 'notice' && until(n) >= today).sort((a, b) => until(a).localeCompare(until(b)))[0];
  if (!x) return null;
  const closed = opensJoin(x) && joinClosed(s);
  const href = !closed && x.nt?.label && webLink(x.nt.link) ? webLink(x.nt.link) : `/feed/${x.slug || slugOf(x)}`;
  return { href, text: esc(x.title || x.excerpt || ''), cta: closed ? 'Closed' : String((href.startsWith('/feed/') ? '' : x.nt?.label) || 'Read'), closed };
}

/** Feed items in the shape the feed pages already draw. */
const formLink = (x: any, forms: any[]) => {
  const id = x.form || x.ev?.form || x.nt?.form;
  const form = id && forms.find((f) => f.id === +id && !f.built && f.status === 'open');
  return form ? `<p><a href="/forms/${esc(form.slug)}">${esc(form.button || form.title)}</a></p>` : '';
};

const eventFacts = (x: any) => {
  if (x.type !== 'event' || !x.ev?.date) return null;
  const day = new Date(`${x.ev.date}T12:00:00Z`);
  const part = (o: Intl.DateTimeFormatOptions) => day.toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
  const link = webLink(x.ev.entryLink);
  return {
    when: `${part({ weekday: 'long' })} ${part({ day: 'numeric', month: 'long', year: 'numeric' })}`,
    time: String(x.ev.time || ''), place: String(x.ev.place || ''),
    button: link ? (x.ev.entry === 'ticket' ? 'Get tickets' : x.ev.entry === 'rsvp' ? 'RSVP' : 'Save a seat') : '', link,
  };
};

export function posts(feed: any[], forms: any[] = [], s?: Site) {
  return published(feed)
    .map((x) => ({
      id: x.id, slug: (x.slug as string) || slugOf(x), title: String(x.title || x.caption || ''), excerpt: String(x.excerpt || ''),
      cover_image_url: picture(x.images?.[0]?.src) || null, category: String(x.type), featured: !!x.pin,
      author_name: String(x.author || '24FPS'), read_minutes: null as number | null, published_at: x.date as string,
      content_html: blocksHtml(x.body) + (x.images ?? []).slice(1).map((i: any) => blocksHtml([{ t: 'img', ...i }])).join('') + (webLink(x.link) ? blocksHtml([{ t: 'media', url: x.link, cap: 'See the original' }]) : '') + noticeButton(x, s) + formLink(x, forms),
      tags: [] as string[], event: eventFacts(x),
    }))
    .sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)));
}

export function events(feed: any[], now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const all = published(feed).filter((x) => x.type === 'event' && x.ev?.date && !x.offBoard)
    .map((x) => {
      const d = new Date(`${x.ev.date}T12:00:00Z`);
      const part = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-GB', { timeZone: 'UTC', ...o }).toUpperCase();
      return {
        spot: String(x.ev.spot || 'auto'),
        href: `/feed/${x.slug || slugOf(x)}`, date: x.ev.date as string, title: String(x.title), info: String(x.excerpt || ''),
        image: picture(x.images?.[0]?.src), kind: String(x.ev.kind || 'Event'), time: String(x.ev.time || ''), venue: String(x.ev.place || ''),
        day: part({ day: '2-digit' }), month: part({ month: 'short' }), weekday: part({ weekday: 'short' }),
        note: String(x.ev.recapNote || ''),
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const coming = all.filter((e) => e.date >= today);
  // The same choice the admin's preview makes: the chosen poster, else the next event not set to Ticket.
  const poster = coming.find((e) => e.spot === 'poster') ?? coming.find((e) => e.spot !== 'ticket') ?? null;
  return { coming, poster, tickets: coming.filter((e) => e !== poster).slice(0, 2), past: all.filter((e) => e.date < today).at(-1) ?? null };
}

export const projects = (list: any[]) => published(list);

export function films(list: any[]) {
  return published(list).filter((p) => p.featured).sort((a, b) => (a.fOrder ?? 99) - (b.fOrder ?? 99)).map((p) => {
    const director = (p.credits ?? []).find((c: string[]) => c[0] === 'Director')?.[1];
    return {
      still: picture(p.still), color: p.color, type: p.type, year: String(p.year ?? ''), title: esc(p.title), log: p.log,
      credit: director ? `Directed by ${director}` : '', href: `/projects/${p.slug}`,
    };
  });
}

/** The site details, with applications opened or closed by the Join form's switch. */
export const siteDetails = async (env: any) => withJoin(site(await saved(env, 'settings')), await saved(env, 'forms'));

/** Changes the saved answers, trying again if someone else saved at the same moment. */
export async function changeAnswers(db: any, change: (rows: any[]) => any[] | null): Promise<boolean> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data: row, error } = await db.from('admin_store').select('data, version').eq('key', 'form-answers').maybeSingle();
    if (error) throw new Error(error.message);
    const next = change(row?.data ?? []);
    if (!next) return false;
    if ((await saveStore(db, null, 'form-answers', next, row?.version ?? 0)).ok) return true;
  }
  return false;
}

export const editAnswers = (db: any, change: { put: any[]; remove: number[] }) => changeAnswers(db, (rows) => mergeAnswers(rows, change));

/** Answers for the admin, newest first, with expired ones cleared out. */
export async function adminAnswers(db: any, rows: any[], forms: any[]) {
  const kept = stillKept(rows, forms);
  if (kept.length !== rows.length) await changeAnswers(db, (all) => stillKept(all, forms));
  return kept.map((r) => answerState(r)).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

export async function addMessage(db: any, input: { name?: string; email?: string; subject?: string; message?: string }, now = new Date()) {
  const clean = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max).replace(/</g, '‹').replace(/>/g, '›');
  const name = clean(input.name, 80).replace(/"/g, '”');
  const email = clean(input.email, 120).replace(/"/g, '”');
  const subject = clean(input.subject, 150).replace(/"/g, '”');
  const body = clean(input.message, 4000);
  if (!name || !subject || !body) return { ok: false as const, error: 'Please fill in every field.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false as const, error: 'That email address does not look right.' };
  for (let attempt = 0; attempt < 3; attempt++) {
    const blockedRow = (await db.from('admin_store').select('data').eq('key', 'blocked').maybeSingle()).data?.data;
    const blocked = Array.isArray(blockedRow) && blockedRow.some((e: unknown) => String(e).toLowerCase() === String(input.email ?? '').trim().toLowerCase());
    const { data: row, error } = await db.from('admin_store').select('data, version').eq('key', 'messages').maybeSingle();
    if (error) throw new Error(error.message);
    const list: any[] = row?.data ?? [];
    const message = {
      id: list.reduce((max, m) => Math.max(max, m.id ?? 0), 0) + 1,
      name, ini: name.split(/\s+/).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase(), email, subject,
      at: now.toISOString(), when: 'Just now',
      date: now.toLocaleString('en-GB', { timeZone: 'Africa/Accra', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }),
      state: blocked ? 'spam' : 'new', read: false, handler: null, draft: null, body, replies: [], notes: [],
    };
    const result = await saveStore(db, null, 'messages', [message, ...list].slice(0, 500), row?.version ?? 0);
    if (result.ok) return { ok: true as const };
  }
  return { ok: false as const, error: 'Please try again in a moment.' };
}
