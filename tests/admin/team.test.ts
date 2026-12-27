import { describe, expect, it } from 'vitest';
import { addMember, approve, findDuplicate, purgeDeleted, readProfile, removeMember, restoreMember, saveMember, saveSubmission, turnDown } from '../../src/lib/admin/team';
import { undo } from '../../src/lib/admin/history';
import { fakeDb } from './fakes';

const admin = { id: 'u1', role: 'admin' as const };
const editor = { id: 'u1', role: 'editor' as const };
const bio = 'I draw boards and cut animatics for the studio and love it a lot.';
const input = {
  name: 'Abena Kusi', category: 'student', role: 'Animator', expertise: ['Animation'], bio,
  email: 'abena@example.test', program: '', nickname: '', portfolio: '', socials: ['https://instagram.com/abena'],
};
const sub = { id: 's1', ...input, socials: {}, initials: 'AK', status: 'pending', photo_url: 'http://photo' };
const member = { id: 'm1', slug: 'abena-kusi', name: 'Abena Kusi', category: 'student', role: 'Animator', expertise: ['Animation'], bio, email: 'abena@example.test', socials: {}, published: true, deleted_at: null };
const db = (members: any[] = [], subs: any[] = [sub]) => fakeDb({
  admin_users: [{ id: 'u1', name: 'Nana Akua' }], member_submissions: structuredClone(subs), members: structuredClone(members),
});

describe('checking a profile', () => {
  it('asks for what is missing', () => {
    const { errors } = readProfile({ ...input, name: ' ', role: '', expertise: [], bio: 'too short', email: 'nope', category: 'x' });
    expect(errors).toHaveLength(6);
  });
  it('works out initials and names the social links', () => {
    const { profile, errors } = readProfile({ ...input, name: 'John Delali  Attah', socials: ['x.com/j', 'https://my.site'] });
    expect(errors).toEqual([]);
    expect(profile).toMatchObject({ name: 'John Delali Attah', initials: 'JA', socials: { twitter: 'https://x.com/j', others: 'https://my.site' }, program: null });
    expect(readProfile({ ...input, socials: ['instagram.com/a b'] }).errors).toContain('A social link cannot have spaces in it.');
  });
});

describe('approving', () => {
  it('puts a new person on the Team page', async () => {
    const d = db();
    expect((await approve(d, editor, 's1', input)).ok).toBe(true);
    expect(d.tables.members[0]).toMatchObject({ slug: 'abena-kusi', published: true, submission_id: 's1', photo_url: 'http://photo' });
    expect(d.tables.member_submissions[0].status).toBe('approved');
    expect(d.tables.history[0]).toMatchObject({ section: 'Team', summary: "approved Abena Kusi's profile", undoable: false });
  });
  it('gives a second person with the same name their own address', async () => {
    const d = db([member]);
    await approve(d, editor, 's1', input);
    expect(d.tables.members[1].slug).toBe('abena-kusi-2');
  });
  it('can update an existing person instead', async () => {
    const d = db([{ ...member, role: 'Old', photo_url: 'http://old' }], [{ ...sub, photo_url: null }]);
    await approve(d, editor, 's1', input, 'm1');
    expect(d.tables.members).toHaveLength(1);
    expect(d.tables.members[0]).toMatchObject({ role: 'Animator', photo_url: 'http://old', slug: 'abena-kusi' });
  });
  it('will not approve twice, or with something missing', async () => {
    const d = db();
    expect((await approve(d, editor, 's1', { ...input, role: '' })).ok).toBe(false);
    await approve(d, editor, 's1', input);
    expect((await approve(d, editor, 's1', input)).ok).toBe(false);
    expect(d.tables.members).toHaveLength(1);
  });
  it('spots someone already on the team', () => {
    expect(findDuplicate(sub, [member])?.id).toBe('m1');
    expect(findDuplicate({ name: ' abena  KUSI ', email: 'other@x.test' }, [member])?.id).toBe('m1');
    expect(findDuplicate({ name: 'Yaw', email: 'yaw@x.test' }, [member])).toBeNull();
  });
});

describe('turning down and editing', () => {
  it('turns a profile down, and that can be undone', async () => {
    const d = db();
    await turnDown(d, editor, 's1');
    expect(d.tables.member_submissions[0].status).toBe('rejected');
    await undo(d, d.tables.history[0].id, 'u1');
    expect(d.tables.member_submissions[0].status).toBe('pending');
  });
  it('saves edits to a waiting profile without publishing it', async () => {
    const d = db();
    await saveSubmission(d, editor, 's1', { ...input, role: 'Director' });
    expect(d.tables.member_submissions[0]).toMatchObject({ role: 'Director', status: 'pending' });
    expect(d.tables.members).toEqual([]);
  });
  it('saves only what changed on a member, and can undo it', async () => {
    const d = db([member]);
    await saveMember(d, editor, 'm1', { ...input, role: 'Director', socials: [] }, false);
    expect(d.tables.members[0]).toMatchObject({ role: 'Director', published: false });
    expect(d.tables.history[0].diff.map((c: any) => c.field)).toEqual(['role', 'published']);
    await undo(d, d.tables.history[0].id, 'u1');
    expect(d.tables.members[0]).toMatchObject({ role: 'Animator', published: true });
  });
  it('adds someone directly', async () => {
    const d = db();
    expect((await addMember(d, editor, input, true)).ok).toBe(true);
    expect(d.tables.members[0]).toMatchObject({ name: 'Abena Kusi', published: true });
  });
});

describe('deleting', () => {
  it('is for admins only', async () => {
    const d = db([member]);
    expect((await removeMember(d, editor, 'm1')).ok).toBe(false);
    expect((await restoreMember(d, editor, 'm1')).ok).toBe(false);
  });
  it('takes the person off the page and can restore them as they were', async () => {
    const d = db([{ ...member, published: false }]);
    await removeMember(d, admin, 'm1');
    expect(d.tables.members[0].published).toBe(false);
    expect(d.tables.members[0].deleted_at).toBeTruthy();
    await restoreMember(d, admin, 'm1');
    expect(d.tables.members[0]).toMatchObject({ published: false, deleted_at: null });
  });
  it('is for good after 30 days', async () => {
    const d = db([{ ...member, deleted_at: '2026-01-01T00:00:00Z', submission_id: 's1' }, { ...member, id: 'm2', deleted_at: '2026-12-20T00:00:00Z' }]);
    const left = await purgeDeleted(d, d.tables.members.slice(), new Date('2026-12-23'));
    expect(left.map((m: any) => m.id)).toEqual(['m2']);
    expect(d.tables.members.map((m) => m.id)).toEqual(['m2']);
    expect(d.tables.member_submissions).toEqual([]);
  });
});
