import { describe, expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { chatFor, saveChat } from '../../src/lib/crew/chat';

const ama = { key: 'm1', manages: false, staff: ['s:Sam'] }, kofi = { key: 'm2', manages: false, staff: ['s:Sam'] }, sam = { key: 's:Sam', manages: true, staff: ['s:Sam'] };
const autos = [{ id: 1, name: 'All members', all: true, members: [] }];
const send = async (db: any, who: typeof ama, f: (convs: any[]) => void) => {
  const base = (await chatFor(db, 'crew', who, autos)).convs, next = structuredClone(base);
  f(next);
  return saveChat(db, 'crew', who, autos, { base, next }, who.manages);
};
const say = (from: string, id: number) => ({ id, from, text: 'hi', read: [from], img: [], files: [] });

describe('chat', () => {
  it('keeps both messages when two people send at once', async () => {
    const db = fakeDb();
    const base = (await chatFor(db, 'crew', ama, autos)).convs;
    for (const [who, id] of [[ama, 10], [kofi, 11]] as const) {
      const next = structuredClone(base);
      next[0].msgs.push(say(who.key, id));
      expect((await saveChat(db, 'crew', who, autos, { base, next }, false)).ok).toBe(true);
    }
    expect((await chatFor(db, 'crew', sam, autos)).convs[0].msgs.map((m: any) => m.from)).toEqual(['m1', 'm2']);
  });
  it('lets people react to a message but not change or fake one', async () => {
    const db = fakeDb();
    await send(db, ama, (c) => c[0].msgs.push(say('m1', 10)));
    expect((await send(db, kofi, (c) => { c[0].msgs[0].reacts = { '👍': ['m2'] }; c[0].msgs[0].read.push('m2'); })).ok).toBe(true);
    for (const bad of [
      (c: any[]) => { c[0].msgs[0].text = 'changed'; },
      (c: any[]) => { c[0].msgs.push(say('m1', 12)); },
      (c: any[]) => { c[0].msgs = []; },
      (c: any[]) => { c[0].name = 'Mine'; },
      (c: any[]) => { c.push({ id: 5, kind: 'group', members: ['m2'], msgs: [] }); },
    ]) expect((await send(db, kofi, bad)).ok).toBe(false);
  });
  it('keeps one-to-one chats private and honours a block', async () => {
    const db = fakeDb();
    await send(db, ama, (c) => c.push({ id: 20, kind: 'dm', members: ['m1', 'm2'], msgs: [say('m1', 21)] }));
    expect((await chatFor(db, 'crew', sam, autos)).convs.map((c) => c.id)).toEqual([1]);
    expect((await chatFor(db, 'crew', kofi, autos)).convs.map((c) => c.id)).toEqual([1, 20]);
    await saveChat(db, 'crew', kofi, autos, { base: [], next: [], blocked: ['m1', 's:Sam'] }, false);
    expect((await chatFor(db, 'crew', kofi, autos)).blocked).toEqual(['m1']);
    expect((await send(db, ama, (c) => c.find((x) => x.id === 20).msgs.push(say('m1', 22)))).ok).toBe(false);
  });
  it('keeps what was deleted or rewritten, for coordinators only', async () => {
    const db = fakeDb();
    await send(db, ama, (c) => c[0].msgs.push({ ...say('m1', 10), text: 'first' }));
    await send(db, ama, (c) => { c[0].msgs[0].text = 'second'; });
    await send(db, ama, (c) => { c[0].msgs[0].gone = true; c[0].msgs[0].text = ''; });
    expect((await chatFor(db, 'crew', sam, autos)).dels.map((x: any) => [x.what, x.text])).toEqual([['edited', 'first'], ['deleted', 'second']]);
    expect((await chatFor(db, 'crew', kofi, autos)).dels).toEqual([]);
  });
  it('leaves a line when somebody is added to or removed from a group', async () => {
    const db = fakeDb();
    await send(db, sam, (c) => c.push({ id: 30, kind: 'group', members: ['s:Sam', 'm1'], name: 'Edit', msgs: [] }));
    await send(db, sam, (c) => { c.find((x) => x.id === 30).members = ['s:Sam', 'm2']; });
    const lines = (await chatFor(db, 'crew', sam, autos)).convs.find((c) => c.id === 30)!.msgs.map((m: any) => [m.ev, m.who]);
    expect(lines).toEqual([['add', ['m2']], ['remove', ['m1']]]);
  });
});
