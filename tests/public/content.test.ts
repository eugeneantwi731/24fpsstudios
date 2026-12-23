import { describe, expect, it } from 'vitest';
import { addMessage, blocksHtml, events, films, posts, safeHtml } from '../../src/lib/public/content';
import { fakeDb } from '../admin/fakes';

const feed = [
  { id: 1, type: 'article', title: 'How we board', excerpt: 'x', author: 'Lois', date: '2026-12-18', status: 'published', images: [{ src: 'data:image/png;base64,AA' }] },
  { id: 2, type: 'post', caption: 'Draft one', author: 'S', date: '2026-12-19', status: 'draft', images: [] },
  { id: 3, type: 'event', title: 'Screening', date: '2026-12-01', status: 'published', images: [], ev: { kind: 'Screening', date: '2027-01-16', time: '6:00 PM', place: 'Studio' } },
];

describe('what the public sees', () => {
  it('shows only published items, newest first', () => {
    expect(posts(feed).map((p) => p.slug)).toEqual(['how-we-board-1', 'screening-3']);
    expect(posts(feed)[0].cover_image_url).toBe('data:image/png;base64,AA');
  });
  it('splits events into coming and past', () => {
    expect(events(feed, new Date('2026-12-23')).coming.map((e) => e.title)).toEqual(['Screening']);
    expect(events(feed, new Date('2027-02-01')).past?.title).toBe('Screening');
  });
  it('puts featured, published projects in their order', () => {
    const p = (slug: string, fOrder: number, featured = true, status = 'published') => ({ slug, title: slug, featured, fOrder, status, credits: [['Director', 'Ama']] });
    expect(films([p('b', 2), p('a', 1), p('c', 3, false), p('d', 4, true, 'draft')]).map((f) => f.href)).toEqual(['/projects/a', '/projects/b']);
    expect(films([p('a', 1)])[0].credit).toBe('Directed by Ama');
  });
  it('lets no script or event handler through', () => {
    const out = safeHtml('<p onclick="x()">Hi <b>there</b><script>alert(1)</script><img src=x onerror=y><a href="javascript:x">no</a><a href="https://a.test">yes</a></p>');
    expect(out).not.toMatch(/<script|<img|onclick="|href="javascript/i);
    expect(out).toContain('<p>Hi <b>there</b>');
    expect(out).toContain('<a href="https://a.test" target="_blank" rel="noopener">yes</a>');
    expect(blocksHtml([{ t: 'gallery', items: [{ src: 'javascript:x', cap: '<i>' }] }])).not.toContain('javascript');
  });
});

describe('the contact form', () => {
  const input = { name: 'Yaw <b>', email: 'y@x.test', subject: 'Hi', message: 'Hello there' };
  it('puts a new message at the top of the admin list', async () => {
    const d = fakeDb({ admin_store: [{ key: 'messages', version: 2, data: [{ id: 4 }] }] });
    expect((await addMessage(d, input, new Date('2026-12-23T10:00:00Z'))).ok).toBe(true);
    const [first] = d.tables.admin_store[0].data;
    expect(first).toMatchObject({ id: 5, state: 'new', read: false, email: 'y@x.test', body: 'Hello there', at: '2026-12-23T10:00:00.000Z' });
    expect(first.name).not.toContain('<');
    expect(d.tables.admin_store[0].version).toBe(3);
  });
  it('refuses a missing field or a bad address', async () => {
    const d = fakeDb({ admin_store: [] });
    expect((await addMessage(d, { ...input, message: ' ' })).ok).toBe(false);
    expect((await addMessage(d, { ...input, email: 'no' })).ok).toBe(false);
    expect(d.tables.admin_store).toEqual([]);
  });
});

describe('a post moved over from the old blog', () => {
  it('keeps its old address', () => {
    expect(posts([{ id: 1, type: 'article', slug: 'hello-24fps', title: 'Hello', status: 'published', date: '2026-07-01', images: [] }])[0].slug).toBe('hello-24fps');
  });
});
