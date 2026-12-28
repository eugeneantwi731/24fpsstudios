import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { callOp, iceServers, FULL } from '../../src/lib/crew/calls';
import { chatFor, saveChat, allConvs } from '../../src/lib/crew/chat';


const ama = { key: 'm1', manages: true, staff: [] }, kofi = { key: 'm2', manages: false, staff: [] };
const T = 1_800_000_000_000;

async function setup() {
  const db = fakeDb();
  const dm = { id: 20, kind: 'dm', members: ['m1', 'm2'], msgs: [] };
  const group = { id: 30, kind: 'group', name: 'Editors', members: ['m1', 'm2', 'm3'], msgs: [] };
  await saveChat(db, 'crew', ama, [], { base: [], next: [dm, group] }, true);
  const find = async (id: number) => (await allConvs(db, 'crew', [])).find((c) => c.id === id);
  const call = (who: string, op: Record<string, unknown>, at = T) => callOp(db, {}, 'crew', who, { dev: `${who}-phone`, ...op }, { name: who.toUpperCase(), find }, at);
  const lines = async (id = 20) => (await chatFor(db, 'crew', kofi, [])).convs.find((c) => c.id === id)!.msgs;
  return { db, call, lines };
}

describe('one-to-one calls', () => {
  it('rings, joins, passes signals to the other side only and notes how long it lasted', async () => {
    const { db, call, lines } = await setup();
    const { id, notify } = await call('m1', { do: 'start', conv: 20, video: true });
    expect(notify).toEqual(['m2']);
    expect((await call('m2', { do: 'poll' })).ringing).toMatchObject({ id, by: 'm1', video: true, dm: true });
    expect((await call('m2', { do: 'join', id }, T + 1000)).ok).toBe(true);
    await call('m2', { do: 'signal', id, to: 'm1', data: { sdp: 'offer' } }, T + 2000);
    const got = (await call('m1', { do: 'poll', id }, T + 2500)).call;
    expect(got.signals.map((s: any) => [s.from, s.d.sdp])).toEqual([['m2', 'offer']]);
    expect((await call('m2', { do: 'poll', id }, T + 2500)).call.signals).toEqual([]);
    expect((await call('m1', { do: 'poll', id, after: got.signals[0].n }, T + 3000)).call.signals).toEqual([]);
    for (const at of [30_000, 55_000]) for (const who of ['m1', 'm2']) await call(who, { do: 'poll', id }, T + at);
    await call('m1', { do: 'end', id }, T + 66_000);
    expect((await call('m2', { do: 'poll', id }, T + 66_500)).call.state).toBe('over');
    expect(await lines()).toMatchObject([{ from: 'm1', text: 'Video call · 1 min 5 s', read: ['m1', 'm2'] }]);
  });

  it('writes a missed call when nobody answers, and a declined one when turned down', async () => {
    const { call, lines } = await setup();
    const first = await call('m1', { do: 'start', conv: 20 });
    expect((await call('m2', { do: 'poll' }, T + 50_000)).ringing).toBeNull();
    const second = await call('m1', { do: 'start', conv: 20 }, T + 60_000);
    expect(second.id).not.toBe(first.id);
    await call('m2', { do: 'end', id: second.id, dev: 'm2-laptop' }, T + 61_000);
    expect((await lines()).map((m: any) => [m.text, m.read])).toEqual([['Missed voice call', ['m1']], ['Voice call · declined', ['m1']]]);
  });

  it('lets one device answer and keeps everyone else out', async () => {
    const { call } = await setup();
    const { id } = await call('m1', { do: 'start', conv: 20 });
    await call('m2', { do: 'join', id });
    expect((await call('m2', { do: 'join', id, dev: 'm2-laptop' })).error).toBe('You joined on another device.');
    expect((await call('m2', { do: 'signal', id, dev: 'm2-laptop', to: 'm1', data: {} })).ok).toBe(false);
    expect((await call('m3', { do: 'join', id })).ok).toBe(false);
  });

  it('ends a call that has gone quiet, and refuses blocked people', async () => {
    const { db, call, lines } = await setup();
    const { id } = await call('m1', { do: 'start', conv: 20 });
    await call('m2', { do: 'join', id });
    await call('m1', { do: 'poll', id }, T + 30_000);
    expect((await call('m1', { do: 'poll', id }, T + 45_000)).call).toMatchObject({ state: 'over', why: 'lost' });
    expect((await lines())[0].text).toBe('Voice call · 1 s');
    await saveChat(db, 'crew', kofi, [], { base: [], next: [], blocked: ['m1'] }, false);
    expect((await call('m1', { do: 'start', conv: 20 }, T + 99_000)).error).toBe('You cannot call them.');
  });
});

describe('group calls and meetings', () => {
  it('rings the group, lets people come and go and writes one line at the end', async () => {
    const { call, lines } = await setup();
    const { id, notify } = await call('m1', { do: 'start', conv: 30, video: true });
    expect(notify).toEqual(['m2', 'm3']);
    await call('m3', { do: 'end', id }, T + 500);
    await call('m2', { do: 'join', id }, T + 1000);
    expect((await call('m3', { do: 'poll' }, T + 2000)).live).toMatchObject([{ id, count: 2, title: 'Editors' }]);
    // Calling a chat that already has a call joins it.
    expect(await call('m3', { do: 'start', conv: 30 }, T + 2500)).toMatchObject({ id, join: true });
    await call('m1', { do: 'end', id }, T + 3000);
    expect((await call('m2', { do: 'poll', id }, T + 3500)).call.state).toBe('on');
    await call('m2', { do: 'end', id }, T + 11_000);
    expect((await lines(30))[0].text).toBe('Video call · 10 s · 2 people');
  });

  it('keeps the state of each person and their reactions', async () => {
    const { call } = await setup();
    const { id } = await call('m1', { do: 'start', conv: 30 });
    await call('m2', { do: 'join', id });
    await call('m2', { do: 'state', id, hand: true, mic: false });
    await call('m2', { do: 'react', id, emoji: '🎉' });
    expect((await call('m2', { do: 'react', id, emoji: 'no' })).ok).toBe(false);
    const got = (await call('m1', { do: 'poll', id })).call;
    expect(got.people.find((p: any) => p.k === 'm2')).toMatchObject({ hand: true, mic: false, name: 'M2' });
    expect(got.reacts).toMatchObject([{ from: 'm2', e: '🎉' }]);
  });

  it('opens a meeting to whoever has its link, up to the limit, and rings people who are added', async () => {
    const { call } = await setup();
    const { id } = await call('m1', { do: 'start', video: true });
    expect((await call('m9', { do: 'poll' })).live).toEqual([]);
    expect(await call('m9', { do: 'peek', id })).toMatchObject({ title: 'Meeting', names: ['M1'] });
    expect((await call('m1', { do: 'invite', id, to: 'm5' })).notify).toEqual(['m5']);
    expect((await call('m5', { do: 'poll' })).ringing.id).toBe(id);
    for (let i = 2; i <= FULL; i++) expect((await call(`m${i}`, { do: 'join', id })).ok).toBe(true);
    expect((await call('m99', { do: 'join', id })).error).toBe('This call is full.');
  });

  it('asks Cloudflare for relay details only when the key is set', async () => {
    expect(await iceServers({})).toHaveLength(2);
    const send = (async () => new Response(JSON.stringify({ iceServers: [{ urls: ['turn:x'], username: 'u', credential: 'c' }] }))) as any;
    expect(await iceServers({ TURN_KEY_ID: 'a', TURN_API_TOKEN: 'b' }, send)).toHaveLength(3);
  });
});
