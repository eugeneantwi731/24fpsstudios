import { describe, expect, it } from 'vitest';
import { notice, posts } from '../../src/lib/public/content';
import { DEFAULTS } from '../../src/lib/public/site';

const now = new Date('2026-12-26T12:00:00Z');
const item = (id: number, nt: object, title = 'Applications') => ({ id, type: 'notice', status: 'published', title, date: '2026-12-20', nt });
const apply = item(1, { label: 'Apply', link: 'https://24fpsstudios.com/join', join: true, until: '' });
const open = { ...DEFAULTS, open: true, close: '2027-01-31' };
const shut = { ...open, open: false };

describe('notices', () => {
  it('pins the notice that ends soonest, and drops ones past their date', () => {
    const soon = item(2, { label: '', link: '', until: '2027-01-02' }, 'Studio closed');
    const old = item(3, { label: '', link: '', until: '2026-12-01' }, 'Old news');
    expect(notice([apply, soon, old], open, now)).toMatchObject({ text: 'Studio closed' });
    expect(notice([old], open, now)).toBeNull();
  });
  it('turns the Join button into a grey Closed when applications are closed', () => {
    expect(notice([apply], open, now)).toMatchObject({ cta: 'Apply', closed: false, href: 'https://24fpsstudios.com/join' });
    expect(notice([apply], shut, now)).toMatchObject({ cta: 'Closed', closed: true });
    expect(posts([apply], [], shut)[0].content_html).toContain('>Closed<');
    expect(posts([apply], [], shut)[0].content_html).not.toContain('href=');
    expect(posts([apply], [], open)[0].content_html).toContain('href="https://24fpsstudios.com/join"');
  });
});
