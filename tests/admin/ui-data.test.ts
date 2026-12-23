import { describe, expect, it } from 'vitest';
import { uiData } from '../../src/lib/admin/ui-data';

const now = new Date('2026-12-23T12:00:00Z');
const data = uiData({
  user: { name: 'Nana Akua', role: 'editor', email: 'n@x.test' },
  applications: [{ id: 'a-uuid', full_name: 'Abena <b> Kusi', email: 'a@x.test', phone: '024"onx', status: 'approved', status_type: 'student', skills: ['Animation'], experience: 'beginner', heard_about: 'poster', why_join: 'I "love" it', portfolio: 'behance.net/a', created_at: '2026-12-23T10:00:00Z', notes: [] }],
  submissions: [{ id: 's-uuid', name: 'Esi Boakye', category: 'student', role: 'Artist', expertise: [], bio: 'b', email: 'e@x.test', socials: {}, photo_url: 'javascript:x', created_at: '2026-12-23T10:00:00Z' }],
  members: [{ id: 'm-uuid', name: 'Yaw Darko', slug: 'yaw', category: 'alumni', role: 'Editor', expertise: ['Editing'], socials: { instagram: 'https://instagram.com/y' }, published: false }],
  history: [],
}, now);

describe('what the screens are given', () => {
  it('uses the design\'s names, with numbers as ids and the real id kept aside', () => {
    expect(data.apps[0]).toMatchObject({ id: 1, uid: 'a-uuid', state: 'accepted', who: 'Student', heard: 'Poster or flyer', when: '2h ago' });
    expect(data.members[0]).toMatchObject({ id: 1, uid: 'm-uuid', first: 'Yaw', last: 'Darko', cat: 'alumni', shown: false, socials: ['https://instagram.com/y'] });
    expect(data.pending[0]).toMatchObject({ id: 'p1', uid: 's-uuid', kind: 'new' });
    expect(data.me).toEqual({ isAdmin: false, name: 'Nana Akua', first: 'Nana', role: 'Editor', email: 'n@x.test' });
  });
  it('cannot carry markup from the public forms into the page', () => {
    expect(data.apps[0].name).not.toContain('<');
    expect(data.apps[0].phone).not.toContain('"');
    expect(data.apps[0].why).toBe('I "love" it');
    expect(data.pending[0].data.photo).toBe('');
  });
});
