import { describe, expect, it } from 'vitest';
import { events } from '../src/lib/public/content';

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
