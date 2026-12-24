// The list of public pages for search engines, built from what is published now.
import type { APIRoute } from 'astro';
import { createClient } from '@supabase/supabase-js';
import { posts, saved } from '../lib/public/content';
import { loadProjects } from '../lib/public/projects-data';

export const prerender = false;

const PAGES = ['/', '/about', '/projects', '/feed', '/team', '/join', '/privacy'];

export const GET: APIRoute = async ({ locals, site }) => {
  const env = (locals as any).runtime?.env;
  const paths = [...PAGES];
  // If a list cannot be read, the rest of the sitemap is still served.
  try {
    const url = env?.PUBLIC_SUPABASE_URL ?? import.meta.env.PUBLIC_SUPABASE_URL;
    const key = env?.PUBLIC_SUPABASE_ANON_KEY ?? import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
    const sb = createClient(url, key);
    const feed = await saved(env, 'feed');
    const stories = feed ? posts(feed) : (await sb.from('blog_posts').select('slug').eq('status', 'published')).data ?? [];
    paths.push(...stories.map((p) => `/feed/${p.slug}`));
    const { data: members } = await sb.from('members').select('slug').eq('published', true);
    paths.push(...(members ?? []).map((m) => `/team/${m.slug}`));
    paths.push(...(await loadProjects(env)).list.map((p) => `/projects/${p.slug}`));
  } catch { /* fixed pages only */ }

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const body = paths.map((p) => `<url><loc>${esc(new URL(p, site).href)}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
