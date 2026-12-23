import { describe, expect, it } from 'vitest';
import { joinClosed, site } from '../../src/lib/public/site';

describe('site details', () => {
  it('uses the usual details until some are saved', () => {
    expect(site(null)).toMatchObject({ year: '2025', contact: 'info@24fpsstudios.com', instagram: '24fps.studio', linkedin: '24fps-studio', open: true });
    expect(site([{ id: 1, contact: 'hi@x.test', instagram: 'a b"<' }])).toMatchObject({ contact: 'hi@x.test', instagram: 'ab', tiktok: '24fps.studio' });
    expect(site([{ id: 1, contact: 'not an address' }]).contact).toBe('info@24fpsstudios.com');
  });
  it('closes applications by the switch or after the closing day', () => {
    const now = new Date('2026-12-23T12:00:00Z');
    expect(joinClosed(site([{ id: 1, open: false }]), now)).toBe(true);
    expect(joinClosed(site([{ id: 1, close: '2026-12-22' }]), now)).toBe(true);
    expect(joinClosed(site([{ id: 1, close: '2026-12-23' }]), now)).toBe(false);
    expect(joinClosed(site(null), now)).toBe(false);
  });
});
