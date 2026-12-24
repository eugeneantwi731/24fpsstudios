import { afterEach, describe, expect, it, vi } from 'vitest';
import { addNote, ago, emailApplicant, portfolioUrl, setState } from '../../src/lib/admin/applications';
import { undo } from '../../src/lib/admin/history';
import { fakeDb } from './fakes';

const actor = { id: 'u1', role: 'editor' as const };
const db = () => fakeDb({
  admin_users: [{ id: 'u1', username: 'akua', name: 'Nana Akua', role_line: 'Coordinator' }],
  join_submissions: [{ id: 'a1', full_name: 'Abena Kusi', email: 'abena@example.test', status: 'pending', notes: [] }],
});
afterEach(() => vi.unstubAllGlobals());

describe('moving an application', () => {
  it('saves the state, who and when, and records it', async () => {
    const d = db();
    expect(await setState(d, actor, 'a1', 'reviewing')).toEqual({ ok: true });
    expect(d.tables.join_submissions[0]).toMatchObject({ status: 'reviewing', reviewed_by: 'Nana Akua' });
    expect(d.tables.join_submissions[0].reviewed_at).toBeTruthy();
    expect(d.tables.history[0]).toMatchObject({ section: 'Applications', summary: 'moved Abena Kusi to Reviewing', user_name: 'Nana Akua' });
  });
  it('can be undone', async () => {
    const d = db();
    await setState(d, actor, 'a1', 'approved');
    await undo(d, d.tables.history[0].id, 'u1');
    expect(d.tables.join_submissions[0].status).toBe('pending');
  });
  it('refuses a state that does not exist, and a missing application', async () => {
    expect((await setState(db(), actor, 'a1', 'maybe')).ok).toBe(false);
    expect((await setState(db(), actor, 'nope', 'approved')).ok).toBe(false);
  });
  it('records nothing when the state is already that', async () => {
    const d = db();
    await setState(d, actor, 'a1', 'pending');
    expect(d.tables.history ?? []).toEqual([]);
  });
});

describe('notes', () => {
  it('adds a note with the writer\'s name, and puts it in the trail', async () => {
    const d = db();
    await addNote(d, actor, 'a1', '  Saw their film.  ');
    expect(d.tables.join_submissions[0].notes[0]).toMatchObject({ by: 'Nana Akua', text: 'Saw their film.' });
    expect(d.tables.history[0]).toMatchObject({ summary: 'added a note on Abena Kusi', undoable: false });
  });
  it('ignores an empty note', async () => {
    expect((await addNote(db(), actor, 'a1', '   ')).ok).toBe(false);
  });
});

describe('emailing an applicant', () => {
  it('sends with the signature, escapes what was typed, and logs it', async () => {
    const send = vi.fn(async () => new Response('{}', { status: 201 }));
    vi.stubGlobal('fetch', send);
    const d = db();
    expect(await emailApplicant(d, { BREVO_API_KEY: 'k' }, actor, 'a1', 'Hello', 'Hi <b>\n\nBye')).toEqual({ ok: true });
    const sent = JSON.parse((send.mock.calls[0] as any)[1].body);
    expect(sent.htmlContent).toContain('Hi &lt;b&gt;');
    expect(sent.htmlContent).toContain('Coordinator');
    expect(d.tables.join_submission_emails[0]).toMatchObject({ to_email: 'abena@example.test', subject: 'Hello', status: 'sent' });
  });
  it('says why when email is not set up, and logs the failure', async () => {
    const d = db();
    expect(await emailApplicant(d, {}, actor, 'a1', 'Hello', 'Hi')).toEqual({ ok: false, error: 'Email is not set up yet: GMAIL_USER and GMAIL_APP_PASSWORD are missing.' });
    expect(d.tables.join_submission_emails[0].status).toBe('failed');
  });
  it('stops an empty subject or message', async () => {
    expect((await emailApplicant(db(), {}, actor, 'a1', ' ', 'x')).ok).toBe(false);
    expect((await emailApplicant(db(), {}, actor, 'a1', 'x', ' ')).ok).toBe(false);
  });
});

describe('what is shown', () => {
  it('only links to web addresses', () => {
    expect(portfolioUrl('behance.net/abena')).toBe('https://behance.net/abena');
    expect(portfolioUrl('http://a.test/x')).toBe('http://a.test/x');
    expect(portfolioUrl('javascript:alert(1)')).toBeNull();
    expect(portfolioUrl('')).toBeNull();
  });
  it('says how long ago', () => {
    const now = new Date('2026-12-23T12:00:00Z');
    expect(ago('2026-12-23T11:30:00Z', now)).toBe('30m ago');
    expect(ago('2026-12-23T07:00:00Z', now)).toBe('5h ago');
    expect(ago('2026-12-20T12:00:00Z', now)).toBe('3 days ago');
    expect(ago('2026-12-09T12:00:00Z', now)).toBe('2 weeks ago');
  });
});
