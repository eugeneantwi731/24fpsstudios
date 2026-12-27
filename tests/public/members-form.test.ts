import { describe, expect, it } from 'vitest';
import { formLive, memberGate } from '../../src/lib/public/forms';

const form = { id: 7, status: 'open', who: 'members' } as any;
const me = { id: 'a1', alumni: false };

describe('members-only forms', () => {
  it('is open like any other form; who may answer is checked separately', () => {
    expect(formLive(form, 0)).toBe(true);
  });
  it('asks someone who is not signed in to sign in', () => {
    expect(memberGate(form, null, [], false)).toBe('signin');
    expect(memberGate(form, me, [], false)).toBeNull();
  });
  it('leaves forms for anyone alone, and lets a personal link through', () => {
    expect(memberGate({ ...form, who: 'anyone' }, null, [], false)).toBeNull();
    expect(memberGate(form, null, [], true)).toBeNull();
  });
  it('can keep alumni out', () => {
    expect(memberGate(form, { ...me, alumni: true }, [], false)).toBeNull();
    expect(memberGate({ ...form, mAlumni: false }, { ...me, alumni: true }, [], false)).toBe('alumni');
  });
  it('can take one answer per member', () => {
    const rows = [{ form: 7, member: 'a1' }, { form: 8, member: 'b2' }];
    expect(memberGate(form, me, rows, false)).toBeNull();
    expect(memberGate({ ...form, mOnce: true }, me, rows, false)).toBe('done');
    expect(memberGate({ ...form, mOnce: true }, { id: 'b2', alumni: false }, rows, false)).toBeNull();
  });
});
