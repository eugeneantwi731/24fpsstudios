import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { callOp, iceServers, FULL, BIG } from '../../src/lib/crew/calls';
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

  it('leaves nothing behind when the caller cancels straight away', async () => {
    const { call, lines } = await setup();
    const first = await call('m1', { do: 'start', conv: 20 });
    await call('m1', { do: 'end', id: first.id }, T + 2000);
    expect((await call('m2', { do: 'poll' }, T + 2500)).ringing).toBeNull();
    expect(await lines()).toEqual([]);
    // One left ringing for a while was a real call.
    const second = await call('m1', { do: 'start', conv: 20 }, T + 10_000);
    await call('m1', { do: 'end', id: second.id }, T + 20_000);
    expect((await lines()).map((m: any) => m.text)).toEqual(['Missed voice call']);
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

describe('big calls through the SFU', () => {
  async function big() {
    const db = fakeDb();
    const members = Array.from({ length: 60 }, (_, i) => `m${i + 1}`);
    await db.from('admin_store').insert({ key: 'chat:crew:30', data: { id: 30, kind: 'group', name: 'All hands', members }, version: 1 });
    const asked: { path: string; body: any }[] = [];
    let made = 0;
    const env = {
      SFU_APP_ID: 'app', SFU_APP_SECRET: 'secret',
      SFU_FETCH: async (url: string, init: any) => {
        const path = url.split('/sessions/')[1], body = init.body ? JSON.parse(init.body) : null;
        expect(init.headers.Authorization).toBe('Bearer secret');
        asked.push({ path, body });
        if (path === 'new') return new Response(JSON.stringify({ sessionId: `session${++made}` }));
        return new Response(JSON.stringify({ sessionDescription: { sdp: 'from-sfu' }, requiresImmediateRenegotiation: !body?.sessionDescription, tracks: body?.tracks?.map((t: any, i: number) => ({ ...t, mid: String(i) })) }));
      },
    };
    const who = { name: 'Someone', find: async (n: number) => (await allConvs(db, 'crew', [])).find((c) => c.id === n) };
    const call = (me: string, op: any, at = T) => callOp(db, env, 'crew', me, { dev: `dev-${me}`, ...op }, who, at) as Promise<any>;
    return { db, call, asked };
  }

  it('lets fifty in and no more', async () => {
    const { call } = await big();
    const { id, sfu } = await call('m1', { do: 'start', conv: 30 });
    expect(sfu).toBe(true);
    for (let i = 2; i <= BIG; i++) expect((await call(`m${i}`, { do: 'join', id })).ok).toBe(true);
    expect((await call('m51', { do: 'join', id })).error).toBe('This call is full.');
  });

  it('chooses the sessions itself and never shows them to a browser', async () => {
    const { call, asked } = await big();
    const { id } = await call('m1', { do: 'start', conv: 30 });
    await call('m2', { do: 'join', id });
    await call('m1', { do: 'sfu', step: 'publish', id, sdp: 'offer', audio: '0', video: '1' });
    const seen = (await call('m2', { do: 'poll', id })).call;
    expect(seen.people.find((p: any) => p.k === 'm1').pub).toBeGreaterThan(0);
    expect(JSON.stringify(seen)).not.toContain('session1');
    const got = await call('m2', { do: 'sfu', step: 'pull', id, tracks: [{ k: 'm1', name: 'a', sessionId: 'somebody-elses' }] });
    expect(got).toMatchObject({ ok: true, offer: 'from-sfu', tracks: [{ k: 'm1', name: 'a', mid: '0' }] });
    expect(asked.at(-1)!.body.tracks).toEqual([{ location: 'remote', sessionId: 'session1', trackName: 'a' }]);
    expect((await call('m3', { do: 'sfu', step: 'pull', id, tracks: [{ k: 'm1', name: 'a' }] })).ok).toBe(false);
  });

  it('keeps people who say they are there and drops those who go quiet', async () => {
    const { call } = await big();
    const { id } = await call('m1', { do: 'start', conv: 30 });
    for (const who of ['m2', 'm3']) await call(who, { do: 'join', id });
    for (let t = 10_000; t <= 300_000; t += 10_000) for (const who of ['m1', 'm2']) await call(who, { do: 'poll', id, beat: true }, T + t);
    const seen = (await call('m1', { do: 'poll', id }, T + 301_000)).call;
    expect(seen.people.map((p: any) => p.k).sort()).toEqual(['m1', 'm2']);
  });

  it('leaves one-to-one calls going straight between the two', async () => {
    const { db, call } = await big();
    await db.from('admin_store').insert({ key: 'chat:crew:31', data: { id: 31, kind: 'dm', members: ['m1', 'm2'] }, version: 1 });
    expect((await call('m1', { do: 'start', conv: 31 })).sfu).toBe(false);
  });
});

describe('muting a group for a while', () => {
  it('lets someone set only their own mute and its end', async () => {
    const db = fakeDb();
    const conv = { id: 40, kind: 'group', name: 'Editors', members: ['m1', 'm2'], msgs: [], ts: 0 };
    await db.from('admin_store').insert({ key: 'chat:crew:40', data: conv, version: 1 });
    const me = { key: 'm2', manages: false, staff: [] };
    const save = (next: any) => saveChat(db, 'crew', me, [], { base: [conv], next: [next] }, false);
    expect((await save({ ...conv, muted: ['m2'], mutedTill: { m2: 123 } })).ok).toBe(true);
    expect((await save({ ...conv, mutedTill: { m1: 123 } })).ok).toBe(false);
  });
});


describe('send buttons', () => {
  it('shows an icon and keeps the word as the name', async () => {
    const { sendIcons } = await import('../../src/lib/send-icon');
    const out = sendIcons('<button class="btn2 pink" data-fb="send">Send</button><button>Send all</button>');
    expect(out).toContain('data-fb="send" aria-label="Send" title="Send"><svg');
    expect(out).toContain('<button>Send all</button>');
  });
});

describe('meetings', () => {
  const list = async (call: any, who: string, at: number) => (await call(who, { do: 'poll', log: true }, at)).meetings;

  it('keeps the name it was given', async () => {
    const { call } = await setup();
    const { id } = await call('m1', { do: 'start', conv: 0, to: ['m2'], title: '  Edit review  ' });
    expect((await call('m2', { do: 'poll' })).ringing).toMatchObject({ title: 'Edit review' });
    await call('m1', { do: 'end', id }, T + 20_000);
    expect(await list(call, 'm1', T + 21_000)).toMatchObject([{ title: 'Edit review' }]);
  });

  it('rings the people picked and is logged with how many joined', async () => {
    const { call } = await setup();
    const { id, notify } = await call('m1', { do: 'start', conv: 0, video: true, to: ['m2', 'm3', 'm1', 'nonsense'] });
    expect(notify).toEqual(['m2', 'm3']);
    expect((await call('m2', { do: 'poll' })).ringing).toMatchObject({ id, by: 'm1', title: 'Meeting' });
    await call('m2', { do: 'join', id }, T + 1000);
    await call('m2', { do: 'end', id }, T + 11_000);
    await call('m1', { do: 'end', id }, T + 11_000);
    expect(await list(call, 'm1', T + 12_000)).toMatchObject([{ id, by: 'm1', video: true, count: 2, joined: true, ms: 10_000 }]);
    // Someone rung who did not join sees it as missed; a stranger sees nothing.
    expect(await list(call, 'm3', T + 12_000)).toMatchObject([{ count: 2, joined: false }]);
    expect(await list(call, 'm4', T + 12_000)).toEqual([]);
  });

  it('can be taken off one person\'s log, and a slip is never logged', async () => {
    const { call } = await setup();
    const slip = await call('m1', { do: 'start', conv: 0 });
    await call('m1', { do: 'end', id: slip.id }, T + 2000);
    expect(await list(call, 'm1', T + 3000)).toEqual([]);
    const real = await call('m1', { do: 'start', conv: 0, to: ['m2'] }, T + 10_000);
    await call('m1', { do: 'end', id: real.id }, T + 30_000);
    await call('m1', { do: 'hide', ids: [real.id] }, T + 31_000);
    expect(await list(call, 'm1', T + 32_000)).toEqual([]);
    expect(await list(call, 'm2', T + 32_000)).toHaveLength(1);
  });
});
