// Reports, handled from the Overseer.
import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { changeRow, readRow } from '../../src/lib/admin/access';
import { overseerReport, overseerReports } from '../../src/lib/crew/overseer';

const actor = { key: 's:Sam', name: 'Sam' };
const nameOf = (k: string) => ({ m1: 'Ama', m2: 'Kofi' } as Record<string, string>)[k] ?? k;
const report = { id: 9, conv: 5, msg: 2, by: 'm1', ts: 30, note: 'rude', state: 'open' };

async function setup() {
  const db = fakeDb();
  await changeRow(db, 'chat:crew:5', () => ({ id: 5, kind: 'dm', members: ['m1', 'm2'], msgs: [{ id: 2, from: 'm2', ts: 20, text: 'unkind' }] }));
  await changeRow(db, 'chatctl:crew', () => ({ off: [], reports: [report] }));
  const act = (what: string) => overseerReport(db, 'crew', { report: 9, do: what }, actor, []);
  const ctl = () => readRow(db, 'chatctl:crew') as Promise<any>;
  return { db, act, ctl };
}

describe('reports in the Overseer', () => {
  it('names who reported whom, and says what can be done', () => {
    const convs = [{ id: 5, msgs: [{ id: 2, from: 'm2' }] }];
    expect(overseerReports([report], [], convs, nameOf, 'crew')).toEqual([
      { room: 'crew', id: 9, conv: 5, msg: 2, ts: 30, note: 'rude', state: 'open', by: 'Ama', about: 'Kofi', canOff: true, isOff: false },
    ]);
    // Chat is never turned off for staff, and everyone in the admin chat is staff.
    expect(overseerReports([report], [], [{ id: 5, msgs: [{ id: 2, from: 's:Sam' }] }], nameOf, 'crew')[0].canOff).toBe(false);
    expect(overseerReports([report], [], convs, nameOf, 'admin')[0].canOff).toBe(false);
  });

  it('dismisses a report and opens it again', async () => {
    const { act, ctl } = await setup();
    await act('dismiss');
    expect((await ctl()).reports[0].state).toBe('dismissed');
    await act('open');
    expect((await ctl()).reports[0].state).toBe('open');
  });

  it('removes the reported message, keeping a copy', async () => {
    const { db, act, ctl } = await setup();
    expect((await act('remove')).ok).toBe(true);
    expect(((await readRow(db, 'chat:crew:5')) as any).msgs[0]).toMatchObject({ gone: true, text: '' });
    expect(((await readRow(db, 'chatlog:crew')) as any)[0].text).toBe('unkind');
    expect((await ctl()).reports[0].state).toBe('removed');
  });

  it('turns chat off for who was reported, and back on', async () => {
    const { act, ctl } = await setup();
    await act('off');
    expect(await ctl()).toMatchObject({ off: ['m2'], reports: [{ state: 'off' }] });
    await act('on');
    expect((await ctl()).off).toEqual([]);
  });

  it('refuses a report that is not there', async () => {
    const { db } = await setup();
    expect((await overseerReport(db, 'crew', { report: 1, do: 'dismiss' }, actor, [])).ok).toBe(false);
  });
});
