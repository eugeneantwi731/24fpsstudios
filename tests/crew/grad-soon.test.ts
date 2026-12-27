import { describe, expect, it } from 'vitest';
import { gradJobsDue } from '../../src/lib/crew/jobs';
import { build } from '../../src/lib/crew/mail';

const people = [
  { uid: 'a', name: 'Caleb Otu', cat: 'student', staff: false },
  { uid: 'b', name: 'Ama Owusu', cat: 'student', staff: false },
  { uid: 'c', name: 'Eugene Antwi', cat: 'alumni', staff: true },
] as any[];
const who = { people, find: (id: any) => people.find((p) => p.uid === id) } as any;
const grads = { a: '2027-07', b: '2027-07' };
const prods = [{ name: 'Sample', state: 'open', depts: [{ name: 'Animation', lead: 'a' }] }, { name: 'Old', state: 'closed', depts: [{ name: 'Sound', lead: 'b' }] }];

describe('graduating soon', () => {
  const at = (day: string) => gradJobsDue(who, grads, { treasurer: 'a' }, prods, new Date(`${day}T09:00:00Z`));

  it('names only someone who holds a job, with each job', () => {
    expect(at('2027-06-02')).toEqual([{ uid: 'a', name: 'Caleb Otu', grad: '2027-07', jobs: ['your treasurer', 'the Animation lead in Sample'] }]);
  });
  it('starts a month before and stops once they have moved to Alumni', () => {
    expect(at('2027-05-31')).toEqual([]);
    expect(at('2027-07-31')).toHaveLength(1);
    expect(at('2027-08-01')).toEqual([]);
  });
  it('writes the email from the design, with its own switch', () => {
    const made = build('grad-soon', { first: 'Eugene', name: 'Caleb Otu', grad: '2027-07', jobs: ['your treasurer'] });
    expect(made.subject).toBe('Caleb Otu graduates in July 2027');
    expect(made.html).toContain('moves to Alumni on 1 August 2027');
    expect(made.html).toContain('People with a job who graduate soon');
  });
});
