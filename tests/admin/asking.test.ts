import { describe, expect, it } from 'vitest';
import { approve, askForChanges, resubmit, saveMember } from '../../src/lib/admin/team';
import { fakeDb } from './fakes';

const actor = { id: 'u1', role: 'editor' as const };
const bio = 'I draw boards and cut animatics for the studio and love it a lot.';
const input = { name: 'Abena Kusi', category: 'student', role: 'Animator', expertise: ['Animation'], bio, email: 'a@x.test', program: '', nickname: '', portfolio: '', socials: [] };
const jpeg = 'data:image/jpeg;base64,/9j/4AAQ';
const token = 'a'.repeat(32);

function db(tables: Record<string, any[]>) {
  const uploads: string[] = [];
  const d: any = fakeDb({ admin_users: [{ id: 'u1', name: 'Nana' }], ...tables });
  d.storage = { from: () => ({
    upload: async (path: string) => { uploads.push(path); return { error: null }; },
    getPublicUrl: (path: string) => ({ data: { publicUrl: `https://files.test/${path}` } }),
  }) };
  return { d, uploads };
}
const sub = { id: 's1', ...input, socials: {}, status: 'pending', photo_url: null };

describe('photos', () => {
  it('uploads a new photo for a member', async () => {
    const { d, uploads } = db({ members: [{ id: 'm1', ...input, socials: {}, published: true }] });
    await saveMember(d, actor, 'm1', { ...input, photo: jpeg }, true);
    expect(uploads).toHaveLength(1);
    expect(d.tables.members[0].photo_url).toBe(`https://files.test/${uploads[0]}`);
  });
  it('uses it when approving, and refuses what is not a picture', async () => {
    const { d, uploads } = db({ members: [], member_submissions: [structuredClone(sub)] });
    expect((await approve(d, actor, 's1', { ...input, photo: 'data:text/html;base64,AAAA' })).ok).toBe(false);
    await approve(d, actor, 's1', { ...input, photo: jpeg });
    expect(uploads).toHaveLength(1);
    expect(d.tables.members[0].photo_url).toContain('https://files.test/');
  });
});

describe('asking for changes', () => {
  it('keeps what they sent and opens a link for them', async () => {
    const { d } = db({ member_submissions: [structuredClone(sub)] });
    expect((await askForChanges(d, actor, 's1', token)).ok).toBe(true);
    expect(d.tables.member_submissions[0]).toMatchObject({ edit_token: token, status: 'pending' });
    expect(d.tables.member_submissions[0].asked_at).toBeTruthy();
    expect(d.tables.member_submissions[0].prev.role).toBe('Animator');
    expect((await askForChanges(d, actor, 's1', 'short')).ok).toBe(false);
  });
  it('saves a new photo they send', async () => {
    const { d, uploads } = db({ member_submissions: [{ ...sub, edit_token: token, asked_at: '2026-12-20T00:00:00Z' }] });
    expect((await resubmit(d, token, { ...input, photo: jpeg }, new Date('2026-12-23'))).ok).toBe(true);
    expect(d.tables.member_submissions[0].photo_url).toBe(`https://files.test/${uploads[0]}`);
  });
  it('takes their new version once, within 14 days', async () => {
    const asked = { ...sub, edit_token: token, asked_at: '2026-12-20T00:00:00Z', prev: { role: 'Animator' } };
    const { d } = db({ member_submissions: [structuredClone(asked)] });
    const now = new Date('2026-12-23');
    expect((await resubmit(d, 'b'.repeat(32), input, now)).ok).toBe(false);
    expect((await resubmit(d, token, { ...input, role: 'Director' }, now)).ok).toBe(true);
    expect(d.tables.member_submissions[0]).toMatchObject({ role: 'Director', asked_at: null });
    expect((await resubmit(d, token, input, now)).ok).toBe(false);
    const late = db({ member_submissions: [structuredClone(asked)] });
    expect((await resubmit(late.d, token, input, new Date('2027-01-10'))).ok).toBe(false);
  });
});
