import { describe, expect, it } from 'vitest';
import { addFeedback, feedbackFor, setFeedbackStatus } from '../../src/lib/admin/feedback';
import { fakeDb } from './fakes';

const ama = { id: 'u1', name: 'Ama' };
const kofi = { id: 'u2', name: 'Kofi' };
const report = { kind: 'bug', text: 'The page jumps', page: 'Team', app: 'Admin', dev: 'Chrome on Windows' };

describe('feedback', () => {
  it('keeps who sent it from the sign-in, never from what was sent', async () => {
    const db = fakeDb({ admin_store: [] });
    const item = await addFeedback(db, ama, { ...report, name: 'Someone else', by: 'u2', st: 'fixed' });
    expect(item).toMatchObject({ by: 'u1', name: 'Ama', who: 's:Ama', st: 'new', notes: [] });
  });
  it('shows people their own reports and admins all of them', async () => {
    const db = fakeDb({ admin_store: [] });
    await addFeedback(db, ama, report);
    await addFeedback(db, kofi, { ...report, kind: 'idea', text: 'Add a dark mode' });
    expect((await feedbackFor(db, 'u1', false)).map((x) => x.name)).toEqual(['Ama']);
    expect(await feedbackFor(db, 'u1', true)).toHaveLength(2);
  });
  it('refuses a report with nothing in it and a screenshot that is not a picture', async () => {
    const db = fakeDb({ admin_store: [] });
    await expect(addFeedback(db, ama, { ...report, text: ' a ' })).rejects.toThrow();
    const item = await addFeedback(db, ama, { ...report, shot: 'javascript:alert(1)' });
    expect(item.shot).toBeNull();
  });
  it('records a status change with its note', async () => {
    const db = fakeDb({ admin_store: [] });
    const { id } = await addFeedback(db, ama, report);
    const out = await setFeedbackStatus(db, kofi, id, 'fixed', '');
    expect(out).toMatchObject({ st: 'fixed', by: 'u1' });
    expect(out!.notes[0]).toMatchObject({ by: 'Kofi', text: 'This is fixed. Thanks for telling us.' });
    expect(await setFeedbackStatus(db, kofi, id, 'nonsense', '')).toBeNull();
  });
});
