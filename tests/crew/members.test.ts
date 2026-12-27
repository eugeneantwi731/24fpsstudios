import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { num } from '../../src/lib/crew/classroom';
import { membersOp, membersView } from '../../src/lib/crew/members';

const co = { uid: '00000000-0000-0000-0000-000000000001', name: 'Sam', staff: true, co: true };
const member = { uid: '00000000-0000-0000-0000-000000000002', name: 'Ama', staff: false, co: false };
const people = [{ uid: member.uid }];

describe('members page', () => {
  it('keeps notes for coordinators only, and only the writer removes one', async () => {
    const db = fakeDb();
    expect((await membersOp(db, member, { op: 'mb-note', who: num(member.uid), text: 'x' }, people)).ok).toBe(false);
    await membersOp(db, co, { op: 'mb-note', who: num(member.uid), text: 'Exams' }, people);
    const note = (await membersView(db, co)).MB_NOTES[num(member.uid)][0];
    expect(note).toMatchObject({ by: 'Sam', text: 'Exams' });
    expect((await membersView(db, member)).MB_NOTES).toEqual({});
    await membersOp(db, { ...co, uid: 'other' }, { op: 'mb-ndel', who: num(member.uid), id: note.id }, people);
    expect((await membersView(db, co)).MB_NOTES[num(member.uid)]).toHaveLength(1);
    await membersOp(db, co, { op: 'mb-ndel', who: num(member.uid), id: note.id }, people);
    expect((await membersView(db, co)).MB_NOTES[num(member.uid)]).toHaveLength(0);
  });
  it('lets a coordinator change the at-risk rule within limits', async () => {
    const db = fakeDb();
    expect((await membersOp(db, co, { op: 'mb-rule', key: 'pct', value: 500 }, people)).ok).toBe(false);
    await membersOp(db, co, { op: 'mb-rule', key: 'row', value: 2 }, people);
    expect((await membersView(db, co)).rule).toEqual({ row: 2, pct: 50, min: 4 });
  });
});
