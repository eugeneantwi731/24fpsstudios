// Voice and video calls in Crew chat and Admin chat: one-to-one, group and meeting links.
// Between a few people the sound and picture go straight between the browsers (WebRTC); in a
// group call with the Cloudflare SFU keys set, they go through Cloudflare (see sfu.ts). This
// rings, says who is in the call, passes the messages needed to connect, and writes the call
// into the chat when it ends.

import { changeRow, readRow } from '../admin/access';
import { bump, type Room } from './chat';
import { addTracks, answerOffer, closeTracks, hasSfu, newSession } from './sfu';

type Row = Record<string, any>;
export interface Person {
  /** The one device of theirs that is in the call. */
  dev: string;
  name: string; n: number; seen: number; left?: boolean;
  mic: boolean; cam: boolean; screen: boolean; hand: boolean;
  /** Their SFU sessions: the one they send on (n changes when it is replaced) and the one they receive on. */
  pub?: { id: string; n: number };
  sub?: string;
}
export interface Call {
  id: string; conv: number; video: boolean; by: string; at: number;
  /** When a second person first joined. */
  on?: number; end?: number; why?: string;
  dm: boolean; title: string;
  /** Who sees that the call is going on. Anyone else needs its link. */
  who: string[] | 'all';
  /** Who is being rung, and since when. */
  ringing: Record<string, number>;
  people: Record<string, Person>;
  box: Record<string, { n: number; from: string; j: number; d: Row }[]>;
  reacts: { n: number; from: string; e: string }[];
  seq: number;
  /** The sound and picture go through the SFU. */
  sfu?: boolean;
}
type Calls = Record<string, Call>;
export interface Caller {
  name: string;
  /** The chat with this number, with its members as the app has them now. */
  find: (conv: number) => Promise<Row | undefined>;
}

/** Cancelled this soon after starting, unanswered, a call was a slip of the finger: the chat is not told. */
const SLIP = 5_000;
const RING = 45_000, QUIET_ALONE = 20_000, QUIET = 40_000, KEPT = 60_000;
/** Without the SFU every browser sends its picture to every other one, so calls stay small. */
export const FULL = 8;
export const BIG = 50;
// People in a big call say they are still there in rows of their own, so fifty of them do not
// all write to the one row of calls. One of them copies those times across now and then.
const QUIET_BIG = 90_000, STALE = 30_000;
const room4 = (c: Call) => (c.sfu ? BIG : c.dm ? 2 : FULL);
const beatKey = (room: Room, id: string, k: string) => `callbeat:${room}:${id}:${k}`;
/** Groups bigger than this are not rung; they see that a call is on and can join. */
const RINGS = 16;
export const REACTIONS = ['👍', '❤️', '😂', '😮', '👏', '🎉'];
const key = (room: Room) => `calls:${room}`;
const KEY = /^(m\d+|s:.+|a:.+)$/;

/** The meetings on one person's call log: those they started, joined or were rung for, newest first. */
async function meetingsOf(db: any, room: Room, me: string): Promise<Row[]> {
  const log: Row[] = (await readRow(db, `calllog:${room}`)) ?? [];
  return log.filter((e) => !e.conv && (e.by === me || e.joined.includes(me) || (Array.isArray(e.to) && e.to.includes(me))) && !(e.hidden ?? []).includes(me))
    .slice(-30).reverse()
    .map((e) => ({ id: e.id, at: e.at, title: e.title, by: e.by, video: e.video, ms: e.ms, count: e.joined.length, joined: e.joined.includes(me), to: e.to }));
}
const no = (error: string) => ({ ok: false as const, error });

const inCall = (c: Call) => Object.entries(c.people).filter(([, p]) => !p.left);
const finish = (c: Call, why: string, now: number) => { c.end = now; c.why = why; c.box = {}; c.ringing = {}; };

/** Drops whoever has gone quiet, stops old ringing, ends empty calls and forgets old ones. */
function settle(all: Calls, now: number): Call[] {
  const ended: Call[] = [];
  for (const c of Object.values(all)) {
    if (c.end) { if (now - c.end > KEPT) delete all[c.id]; continue; }
    for (const [, p] of inCall(c)) if (now - p.seen > (c.sfu ? QUIET_BIG : c.on ? QUIET : QUIET_ALONE)) p.left = true;
    for (const [k, at] of Object.entries(c.ringing)) if (now - at > RING) delete c.ringing[k];
    const here = inCall(c).length;
    // One-to-one is over when either side goes, or when the ringing stops unanswered.
    const why = !here ? (c.on ? 'lost' : 'missed')
      : c.dm && c.on && here < 2 ? 'lost'
      : c.dm && !c.on && !Object.keys(c.ringing).length ? 'missed' : '';
    if (why) { finish(c, why, now); ended.push(c); }
  }
  return ended;
}

const lasted = (ms: number) => {
  const s = Math.max(1, Math.round(ms / 1000)), m = Math.floor(s / 60);
  return m ? `${m} min ${s % 60} s` : `${s} s`;
};

/** The line the call leaves in its chat. Unanswered, it is unread for whoever did not join. */
async function record(db: any, room: Room, c: Call) {
  const kind = c.video ? 'video call' : 'voice call', Kind = kind[0].toUpperCase() + kind.slice(1);
  const joined = Object.keys(c.people);
  // A call that dropped lasted until the side that went quiet (in a group, the last one) was heard from.
  const heard = Object.values(c.people).map((p) => p.seen);
  const until = c.why !== 'lost' ? c.end! : c.dm ? Math.min(...heard) : Math.max(...heard);
  if (c.why === 'cancelled') return;
  // Who called who, meetings with no chat included.
  await changeRow(db, `calllog:${room}`, (log: Row[] | undefined) => [...(log ?? []), {
    id: c.id, conv: c.conv, at: c.at, by: c.by, to: c.who === 'all' ? 'all' : c.who.filter((k) => k !== c.by), joined,
    video: c.video, dm: c.dm, title: c.title, why: c.why, ms: c.on ? until - c.on : 0,
  }].slice(-1000));
  if (!c.conv) return;
  const text = c.on ? `${Kind} · ${lasted(until - c.on)}${c.dm ? '' : ` · ${joined.length} people`}`
    : c.why === 'declined' ? `${Kind} · declined` : `Missed ${kind}`;
  await changeRow(db, `chat:${room}:${c.conv}`, (conv: Row | undefined) => ({
    ...conv,
    id: c.conv,
    ts: c.end,
    msgs: [...(conv?.msgs ?? []), { id: c.at * 10, from: c.by, text, ts: c.end, read: joined, img: [], files: [] }],
  }));
  await bump(db, room);
}

/** Changes the calls, then writes down whichever calls ended by it. */
async function change(db: any, room: Room, now: number, edit: (all: Calls) => Call[] | void, first?: (all: Calls) => void): Promise<Calls> {
  let ended: Call[] = [];
  const write = () => changeRow(db, key(room), (stored: Calls | undefined) => {
    // Calls kept in an older shape are left behind.
    const next: Calls = structuredClone(Object.fromEntries(Object.entries(stored ?? {}).filter(([, c]) => c.people)));
    first?.(next);
    ended = settle(next, now);
    ended.push(...(edit(next) ?? []));
    return next;
  });
  // Many people joining at once can get in each other's way, so wait a moment and try again.
  let all: Calls | undefined;
  for (let turn = 0; !all; turn++) {
    try { all = await write(); } catch (err) {
      if (turn === 4) throw err;
      await new Promise((done) => setTimeout(done, 40 + Math.random() * 200));
    }
  }
  for (const c of ended) await record(db, room, c);
  return all;
}

/** Big calls: notes that this person is there, and keeps the call's own times from going stale. */
async function stillThere(db: any, room: Room, all: Calls, id: string, me: string, beat: boolean, now: number) {
  if (beat) {
    await changeRow(db, beatKey(room, id, me), () => now);
  }
  const here = inCall(all[id]), oldest = Math.min(...here.map(([, p]) => p.seen));
  // Whoever joined first does the copying; anyone does it if that one has gone.
  const first = [...here].sort((a, b) => a[1].n - b[1].n)[0]?.[0];
  if (now - oldest < STALE || (first !== me && now - oldest < STALE * 2)) return;
  const times = await Promise.all(here.map(async ([k]) => [k, Number(await readRow(db, beatKey(room, id, k))) || 0] as const));
  // The times go in first, so that only those who have really gone quiet are dropped.
  Object.assign(all, await change(db, room, now, () => {}, (stored) => {
    for (const [k, t] of times) { const p = stored[id]?.people[k]; if (p && t > p.seen) p.seen = t; }
  }));
}

/** The four things a browser asks of the SFU. Which sessions they touch is decided here, not by it. */
async function relay(db: any, env: any, room: Room, me: string, dev: string, op: any, now: number): Promise<Row> {
  const id = String(op.id ?? '');
  const call: Call | undefined = (await readRow(db, key(room)))?.[id];
  const mine = call?.people?.[me];
  if (!call || call.end || !call.sfu || !hasSfu(env) || !mine || mine.left || mine.dev !== dev) return no('That call has ended.');
  const keep = (edit: (p: Person, c: Call) => void) => change(db, room, now, (all) => {
    const p = all[id]?.people[me];
    if (p && !p.left && p.dev === dev) edit(p, all[id]);
  });
  const sdp = String(op.sdp ?? '');
  if (sdp.length > 200_000) return no('That did not work.');
  const mid = (v: unknown) => String(v ?? '').slice(0, 8);
  try {
    if (op.step === 'publish') {
      const tracks = [['a', op.audio], ['v', op.video]].filter(([, m]) => m != null)
        .map(([trackName, m]) => ({ location: 'local', trackName, mid: mid(m) }));
      const session = await newSession(env);
      const res = await addTracks(env, session, { sessionDescription: { type: 'offer', sdp }, tracks });
      await keep((p, c) => { p.pub = { id: session, n: ++c.seq }; });
      return { ok: true, sdp: res.sessionDescription?.sdp };
    }
    if (op.step === 'pull') {
      const wanted = (Array.isArray(op.tracks) ? op.tracks : []).slice(0, 64)
        .map((t: any) => ({ k: String(t.k), name: t.name === 'v' ? 'v' : 'a' }))
        .filter((t: any) => t.k !== me && call.people[t.k]?.pub && !call.people[t.k].left);
      if (!wanted.length) return { ok: true, tracks: [] };
      let session = op.fresh ? '' : mine.sub;
      if (!session) {
        session = await newSession(env);
        await keep((p) => { p.sub = session; });
      }
      const res = await addTracks(env, session!, { tracks: wanted.map((t: any) => ({ location: 'remote', sessionId: call.people[t.k].pub!.id, trackName: t.name })) });
      return {
        ok: true,
        offer: res.requiresImmediateRenegotiation ? res.sessionDescription?.sdp : undefined,
        // Answered in the order asked. One that is not ready yet is simply asked for again.
        tracks: wanted.map((t: any, i: number) => ({ ...t, mid: res.tracks?.[i]?.errorCode ? null : res.tracks?.[i]?.mid ?? null })),
      };
    }
    if (!mine.sub) return no('That did not work.');
    if (op.step === 'answer') { await answerOffer(env, mine.sub, sdp); return { ok: true }; }
    if (op.step === 'close') {
      const mids = (Array.isArray(op.mids) ? op.mids : []).slice(0, 64).map(mid).filter(Boolean);
      if (mids.length) await closeTracks(env, mine.sub, mids);
      return { ok: true };
    }
  } catch (err) {
    console.error('[calls]', err);
    return no('The call server did not answer. Trying again.');
  }
  return no('That did not work.');
}

/** Why they cannot ring this chat, or null. */
async function barred(db: any, room: Room, conv: Row | undefined, me: string): Promise<string | null> {
  if (!conv || conv.deleted || !(conv.all || (conv.members ?? []).includes(me))) return 'Send a message first, then call.';
  if (conv.closed) return conv.closed;
  const off: string[] = (await readRow(db, `chatctl:${room}`))?.off ?? [];
  if (off.includes(me)) return 'Chat has been turned off for you.';
  if (conv.kind !== 'dm') return null;
  const other = conv.members.find((k: string) => k !== me);
  const [mine, theirs] = await Promise.all([readRow(db, `chatme:${room}:${me}`), readRow(db, `chatme:${room}:${other}`)]);
  if ((mine?.blocked ?? []).includes(other)) return 'Unblock them to call.';
  if ((theirs?.blocked ?? []).includes(me) || off.includes(other)) return 'You cannot call them.';
  return null;
}

/** How the browsers reach each other. Without the Cloudflare TURN key, some networks cannot connect. */
export async function iceServers(env: any, send: typeof fetch = fetch): Promise<Row[]> {
  const stun = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];
  if (!env?.TURN_KEY_ID || !env?.TURN_API_TOKEN) return stun;
  try {
    const res = await send(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TURN_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 14_400 }),
    });
    if (!res.ok) throw new Error(`TURN answered ${res.status}`);
    const found: any = await res.json();
    return [...stun, ...[found.iceServers ?? []].flat()];
  } catch (err) {
    console.error('[calls]', err);
    return stun;
  }
}

const about = (c: Call) => ({ id: c.id, conv: c.conv, video: c.video, dm: c.dm, title: c.title, by: c.by });

/** What one person in a call is told. */
function view(c: Call, me: string, dev: string, after: number, seen: number) {
  const mine = c.people[me], here = !!mine && !mine.left && mine.dev === dev;
  return {
    ...about(c), state: c.end ? 'over' : c.on ? 'on' : 'ringing', why: c.why, here, n: mine?.n,
    people: inCall(c).map(([k, p]) => ({ k, name: p.name, n: p.n, mic: p.mic, cam: p.cam, screen: p.screen, hand: p.hand, pub: p.pub?.n ?? 0 })),
    sfu: !!c.sfu,
    ringing: Object.keys(c.ringing),
    signals: here ? (c.box[me] ?? []).filter((s) => s.n > after) : [],
    reacts: c.reacts.filter((r) => r.n > seen),
  };
}

const person = (c: Call, dev: string, name: string, now: number): Person =>
  ({ dev, name, n: ++c.seq, seen: now, mic: true, cam: c.video, screen: false, hand: false });

export async function callOp(db: any, env: any, room: Room, me: string, op: any, who: Caller, now = Date.now()): Promise<Row> {
  const dev = String(op.dev ?? '').slice(0, 40), id = String(op.id ?? '');
  if (!dev) return no('That did not work.');
  const sees = (c: Call) => c.who === 'all' || c.who.includes(me);
  const busy = (all: Calls, k: string, but = '') => Object.values(all).some((c) => !c.end && c.id !== but && c.people[k] && !c.people[k].left);

  if (op.do === 'poll') {
    let all: Calls = (await readRow(db, key(room))) ?? {};
    all = Object.fromEntries(Object.entries(all).filter(([, c]) => c.people));
    const mine = all[id]?.people[me];
    const here = !!mine && !all[id].end && !mine.left && mine.dev === dev;
    if (here && all[id].sfu) await stillThere(db, room, all, id, me, !!op.beat, now);
    const beat = here && !all[id].sfu && now - mine.seen > 8_000;
    if (beat || settle(structuredClone(all), now).length) {
      all = await change(db, room, now, (next) => { const p = next[id]?.people[me]; if (p && !p.left && p.dev === dev) p.seen = now; });
    }
    const open = Object.values(all).filter((c) => !c.end);
    const rung = open.find((c) => c.ringing[me]);
    return {
      ok: true,
      call: all[id] ? view(all[id], me, dev, Number(op.after) || 0, Number(op.seen) || 0) : null,
      ringing: rung ? about(rung) : null,
      live: open.filter((c) => c.conv && sees(c)).map((c) => ({ ...about(c), count: inCall(c).length })),
      ...(op.log ? { meetings: await meetingsOf(db, room, me) } : {}),
    };
  }

  // Taking meetings off your own call log.
  if (op.do === 'hide') {
    const ids: unknown[] = Array.isArray(op.ids) ? op.ids : [];
    await changeRow(db, `calllog:${room}`, (log: Row[] | undefined) => (log ?? []).map((e) => (ids.includes(e.id) ? { ...e, hidden: [...new Set([...(e.hidden ?? []), me])] } : e)));
    return { ok: true };
  }

  if (op.do === 'sfu') return relay(db, env, room, me, dev, op, now);

  // A link or a banner shows who is there before joining.
  if (op.do === 'peek') {
    const c: Call | undefined = (await readRow(db, key(room)))?.[id];
    if (!c?.people || c.end) return no('That call has ended.');
    return { ok: true, ...about(c), names: inCall(c).map(([, p]) => p.name) };
  }

  if (op.do === 'start') {
    const number = Number(op.conv) || 0;
    let conv: Row | undefined;
    if (number) {
      conv = await who.find(number);
      const why = await barred(db, room, conv, me);
      if (why) return no(why);
    }
    const dm = conv?.kind === 'dm';
    const members: string[] = number ? (conv!.members ?? []).filter((k: string) => k !== me && !(conv!.left ?? []).includes(k)) : [];
    // A meeting has no chat: it rings whoever was picked, apart from anyone who blocked the caller.
    const invited: string[] = [];
    if (!number && Array.isArray(op.to)) {
      const off: string[] = (await readRow(db, `chatctl:${room}`))?.off ?? [];
      for (const k of [...new Set<string>(op.to.map(String))].filter((k) => k !== me && KEY.test(k) && k.length <= 80).slice(0, RINGS)) {
        const theirs = await readRow(db, `chatme:${room}:${k}`);
        if (!(theirs?.blocked ?? []).includes(me) && !off.includes(k)) invited.push(k);
      }
    }
    const rings = !number ? invited : conv && !conv.all && members.length <= RINGS ? members : [];
    let error = '', made = '', joined = '';
    await change(db, room, now, (all) => {
      error = ''; made = ''; joined = '';
      const open = Object.values(all).filter((c) => !c.end);
      // A chat has one call at a time: calling again joins it.
      const going = number ? open.find((c) => c.conv === number) : undefined;
      if (going) { joined = going.id; return; }
      if (busy(all, me)) { error = 'You are already in a call.'; return; }
      if (dm && busy(all, members[0])) { error = 'They are on another call.'; return; }
      made = crypto.randomUUID();
      const c: Call = {
        id: made, conv: number, video: !!op.video, by: me, at: now, dm,
        title: dm ? '' : String((number ? conv?.name : String(op.title ?? '').trim()) || 'Meeting').slice(0, 60),
        who: conv?.all ? 'all' : [me, ...(number ? members : invited)],
        ringing: Object.fromEntries(rings.filter((k) => !busy(all, k)).map((k) => [k, now])),
        people: {}, box: {}, reacts: [], seq: 0,
        ...(!dm && hasSfu(env) ? { sfu: true } : {}),
      };
      c.people[me] = person(c, dev, who.name, now);
      all[made] = c;
    });
    if (error) return no(error);
    if (joined) return { ok: true, id: joined, join: true };
    return { ok: true, id: made, notify: rings, sfu: !dm && hasSfu(env), ice: await iceServers(env) };
  }

  // Somebody added to a call must not be someone who blocked the person adding them.
  if (op.do === 'invite') {
    const theirs = await readRow(db, `chatme:${room}:${String(op.to)}`);
    const off: string[] = (await readRow(db, `chatctl:${room}`))?.off ?? [];
    if ((theirs?.blocked ?? []).includes(me) || off.includes(String(op.to))) return no('You cannot call them.');
  }

  let error = '', answer: Row = {}, big = false;
  await change(db, room, now, (all) => {
    error = ''; answer = {};
    const c = all[id];
    big = !!c?.sfu;
    if (!c || (c.end && op.do !== 'end')) { error = 'That call has ended.'; return; }
    if (c.end) return;
    const mine = c.people[me];
    const here = mine && !mine.left && mine.dev === dev;

    if (op.do === 'join') {
      if (mine && !mine.left && mine.dev !== dev && !op.move) { error = 'You joined on another device.'; return; }
      if (busy(all, me, id)) { error = 'You are already in a call.'; return; }
      if (!here) {
        if (inCall(c).length >= room4(c) && !(mine && !mine.left)) { error = 'This call is full.'; return; }
        if (c.dm && !sees(c)) { error = 'That call has ended.'; return; }
        c.people[me] = person(c, dev, who.name, now);
        delete c.box[me];
      }
      delete c.ringing[me];
      if (!c.on && inCall(c).length > 1) c.on = now;
      // Whoever was waiting is counted as heard from now.
      for (const [, p] of inCall(c)) p.seen = now;
      return;
    }

    // Ringing can be turned down from any of their devices.
    if (op.do === 'end' && !here) {
      if (!c.ringing[me]) return;
      delete c.ringing[me];
      if (c.dm) { finish(c, 'declined', now); return [c]; }
      return;
    }
    if (!here) { error = 'This call is on another device.'; return; }
    mine.seen = now;

    if (op.do === 'end') {
      mine.left = true; mine.hand = false; mine.screen = false;
      delete c.box[me];
      if (c.dm || !inCall(c).length) { finish(c, c.on ? 'done' : now - c.at < SLIP ? 'cancelled' : 'missed', now); return [c]; }
      return;
    }
    if (op.do === 'signal') {
      const to = String(op.to ?? ''), d = op.data;
      if (!d || !c.people[to] || JSON.stringify(d).length > 40_000) { error = 'That did not work.'; return; }
      c.box[to] = [...(c.box[to] ?? []), { n: ++c.seq, from: me, j: mine.n, d }].slice(-300);
      return;
    }
    if (op.do === 'state') {
      for (const k of ['mic', 'cam', 'screen', 'hand'] as const) if (typeof op[k] === 'boolean') mine[k] = op[k];
      // A voice call that turns a camera on is written down as a video call.
      if (op.cam === true) c.video = true;
      return;
    }
    if (op.do === 'react') {
      if (!REACTIONS.includes(op.emoji)) { error = 'That did not work.'; return; }
      c.reacts = [...c.reacts, { n: ++c.seq, from: me, e: op.emoji }].slice(-20);
      return;
    }
    if (op.do === 'invite') {
      const k = String(op.to ?? '');
      if (!KEY.test(k) || k.length > 80 || (c.people[k] && !c.people[k].left)) { error = 'That did not work.'; return; }
      if (busy(all, k)) { error = 'They are on another call.'; return; }
      // Adding a third person turns a one-to-one call into a group call.
      if (c.dm) { c.dm = false; c.title = 'Group call'; }
      if (inCall(c).length >= room4(c)) { error = 'This call is full.'; return; }
      c.ringing[k] = now;
      if (c.who !== 'all' && !c.who.includes(k)) c.who.push(k);
      answer = { notify: [k] };
      return;
    }
    error = 'That did not work.';
  });
  if (error) return no(error);
  return op.do === 'join' ? { ok: true, sfu: big, ice: await iceServers(env) } : { ok: true, ...answer };
}
