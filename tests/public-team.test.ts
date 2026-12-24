import { describe, expect, it } from 'vitest';
import { accentFor, cleanLink, teamSections, withoutEmptyHeadings } from '../src/lib/public/team';

const m = (slug: string, name: string, category: string, created_at = '2026-01-01') => ({ slug, name, category, created_at });
const leads = { founders: ['eugene'], coordinators: ['sam'] };
const all = [m('ama', 'Ama A', 'alumni'), m('eugene', 'Eugene B', 'alumni'), m('sam', 'Sam C', 'student'), m('kofi', 'Kofi D', 'alumni'), m('fay', 'Fay E', 'faculty')];

describe('the team pages', () => {
  it('groups people in the order the site shows them', () => {
    expect(teamSections(all, leads).map((s) => [s.id, s.list.map((x: any) => x.slug)])).toEqual([
      ['founders', ['eugene']], ['coordinators', ['sam']], ['faculty', ['fay']], ['alumni', ['ama', 'kofi']],
    ]);
  });
  it('gives a member page the colour of their card', () => {
    const sections = teamSections(all, leads);
    expect([accentFor(sections, 'eugene'), accentFor(sections, 'ama'), accentFor(sections, 'kofi')]).toEqual(['pink', 'pink', 'teal']);
  });
  it('mends links as people typed them', () => {
    expect(cleanLink('www.tiktok.com/@son_of_umar1')).toBe('https://www.tiktok.com/@son_of_umar1');
    expect(cleanLink('https:// tiktok.com/@char.paysky')).toBe('https://tiktok.com/@char.paysky');
    expect(cleanLink('karma_karma61')).toBe('');
    expect(cleanLink('javascript:alert(1)')).toBe('');
    expect(cleanLink('http://a.com/x')).toBe('http://a.com/x');
  });
  it('drops headings with nothing in them', () => {
    expect(withoutEmptyHeadings('<h2> </h2><h3><br></h3><h2>Real</h2><p>x</p>')).toBe('<h2>Real</h2><p>x</p>');
  });
});
