import { describe, expect, it } from 'vitest';
import { needsFor } from '../../src/lib/admin/access';
import { goLive } from '../../src/lib/admin/store';
import { formLive } from '../../src/lib/public/forms';

describe('classroom', () => {
  it('counts posting and scheduling as publishing, and removal as deleting', () => {
    const draft = { id: 1, title: 'Walk', state: 'draft' };
    expect(needsFor('classwork', [draft], [{ ...draft, state: 'scheduled' }], [])).toEqual([{ act: 'publish', area: 'Classroom', item: 'Walk' }]);
    expect(needsFor('classwork', [draft], [], [])).toEqual([{ act: 'delete', area: 'Classroom', item: 'Walk' }]);
    expect(needsFor('classwork', [], [draft], [])).toEqual([]);
  });
  it('puts scheduled work live once its time has passed', () => {
    const work = [{ id: 1, state: 'scheduled', sched: { date: '2027-01-04', time: '1:30 PM' } }];
    expect(goLive(work, new Date('2027-01-04T13:29:00Z'))[0].state).toBe('scheduled');
    expect(goLive(work, new Date('2027-01-04T13:31:00Z'))[0]).toMatchObject({ state: 'live', posted: '4 Jan' });
  });
  it('takes answers for a members-only form like any open form; the member check is separate', () => {
    expect(formLive({ status: 'open', who: 'members' }, 0)).toBe(true);
    expect(formLive({ status: 'open' }, 0)).toBe(true);
  });
});
