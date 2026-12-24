import { describe, expect, it } from 'vitest';
import { site, socialLinks } from '../src/lib/public/site';

describe('hiding a social link from the site', () => {
  it('shows all four unless told otherwise', () => {
    expect(socialLinks(site(null)).map((l) => l.key)).toEqual(['instagram', 'tiktok', 'youtube', 'linkedin']);
  });
  it('leaves out the ones switched off in Settings', () => {
    const s = site([{ hidden: ['tiktok', 'linkedin', 'nonsense'] }]);
    expect(s.hidden).toEqual(['tiktok', 'linkedin']);
    expect(socialLinks(s)).toEqual([
      { key: 'instagram', url: 'https://www.instagram.com/24fps.studio' },
      { key: 'youtube', url: 'https://www.youtube.com/@24fps.studio' },
    ]);
  });
});
