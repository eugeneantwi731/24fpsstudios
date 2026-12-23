// The published projects (and the members named in their credits), cleaned for the
// Projects pages: only safe links, known colours and plain formatting get through.
import { getAdminSupabase } from '../supabase-admin';
import { picture, projects, safeHtml, saved, webLink } from './content';

const COLOURS = ['pink', 'teal', 'yellow', 'purple'];
const text = (v: unknown) => String(v ?? '');
const image = (src: unknown) => picture(src).replace(/["<>]/g, '');
const link = (url: unknown) => webLink(url).replace(/["<>]/g, '');
const shot = (i: any) => ({ src: image(i?.src), cap: text(i?.cap) });
const shots = (l: any) => (Array.isArray(l) ? l : []).map(shot).filter((i) => i.src);

function block(b: any) {
  const w = ['medium', 'small'].includes(b?.w) ? b.w : '';
  if (b?.t === 'text') return { t: 'text', html: safeHtml(b.html), sz: Number(b.sz) || 0, c: /^#[0-9a-f]{3,8}$/i.test(b.c) ? b.c : '' };
  if (b?.t === 'gallery') return { t: 'gallery', items: shots(b.items), cols: Math.min(4, Number(b.cols) || 0), mode: b.mode === 'slides' ? 'slides' : '', w };
  if (b?.t === 'img' || b?.t === 'image') return { t: 'gallery', items: shots([b]), cols: 1, mode: '', w };
  const url = link(b?.url);
  if (!url) return null;
  if (b.t === 'file') return { t: 'file', url, name: text(b.name) || 'Download', size: Number(b.size) || 0 };
  return { t: 'media', url, cap: text(b.cap), w };
}

function project(p: any) {
  return {
    slug: text(p.slug).replace(/[^a-z0-9-]/gi, ''),
    title: text(p.title),
    type: text(p.type),
    year: Number(p.year) || 0,
    color: COLOURS.includes(p.color) ? p.color : 'purple',
    still: image(p.still),
    cover: p.cover === 'slides' ? 'slides' : 'still',
    slides: shots(p.slides),
    log: text(p.log),
    video: link(p.video),
    credits: (Array.isArray(p.credits) ? p.credits : []).map((c: any) => [text(c?.[0]), text(c?.[1])]).filter((c: string[]) => c[1]),
    tools: (Array.isArray(p.tools) ? p.tools : []).map(text).filter(Boolean),
    tags: (Array.isArray(p.tags) ? p.tags : []).map(text).filter(Boolean),
    body: (Array.isArray(p.body) ? p.body : []).map(block).filter(Boolean),
    featured: p.featured ? (Number(p.fOrder) || 0) + 1 : 0,
  };
}

export async function loadProjects(env: any) {
  let list = projects((await saved(env, 'projects')) ?? []).map(project).filter((p) => p.slug);
  // Sample projects, on your own computer only, so the design can be seen before
  // anything is published. They never appear on the live site.
  if (!list.length && import.meta.env.DEV) list = (await import('../../data/projects-sample.js')).default.map(project);

  const mem: Record<string, { slug: string; photo: string; color: string }> = {};
  if (list.length) {
    try {
      const { data } = await getAdminSupabase(env).from('members').select('name, slug, photo_url').eq('published', true);
      (data ?? []).forEach((m: any, i: number) => { mem[m.name] = { slug: text(m.slug).replace(/[^a-z0-9-]/gi, ''), photo: image(m.photo_url), color: COLOURS[i % 4] }; });
    } catch { /* credits then show initials */ }
  }
  return { list, mem };
}

/** For a <script type="application/json"> block. */
export const toJson = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
