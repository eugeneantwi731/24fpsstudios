import { describe, expect, it } from 'vitest';
import { events, posts } from '../src/lib/public/content';

const ev = (title: string, date: string, extra: any = {}, more: any = {}) => ({ id: title, type: 'event', status: 'published', title, ev: { date, ...extra }, ...more });
const now = new Date('2027-01-01T12:00:00Z');
const titles = (feed: any[]) => { const e = events(feed, now); return { poster: e.poster?.title ?? null, tickets: e.tickets.map((t) => t.title) }; };

describe("What's On on the home page", () => {
  const a = ev('A', '2027-01-05'), b = ev('B', '2027-01-09', { spot: 'poster' }), c = ev('C', '2027-01-12');
  it('makes the chosen event the poster, else the next one', () => {
    expect(titles([a, b, c])).toEqual({ poster: 'B', tickets: ['A', 'C'] });
    expect(titles([a, c])).toEqual({ poster: 'A', tickets: ['C'] });
  });
  it('keeps a ticket a ticket, and leaves out what was taken off', () => {
    expect(titles([ev('A', '2027-01-05', { spot: 'ticket' })])).toEqual({ poster: null, tickets: ['A'] });
    expect(titles([ev('A', '2027-01-05', {}, { offBoard: true }), c])).toEqual({ poster: 'C', tickets: [] });
  });
});

describe("an event's own page", () => {
  it('carries when, where and the way in', () => {
    const [p] = posts([ev('A', '2027-01-16', { time: '6:00 PM', place: 'Faculty of Art', entry: 'ticket', entryLink: 'https://x.test/t' })]);
    expect(p.event).toEqual({ when: 'Saturday 16 January 2027', time: '6:00 PM', place: 'Faculty of Art', button: 'Get tickets', link: 'https://x.test/t' });
    expect(posts([{ id: 1, type: 'post', status: 'published', title: 'P' }])[0].event).toBe(null);
  });
});
