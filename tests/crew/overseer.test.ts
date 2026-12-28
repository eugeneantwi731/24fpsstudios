import { describe, expect, it } from 'vitest';
import { saveChat, chatFor } from '../../src/lib/crew/chat';
import { overseerAct, overseerView } from '../../src/lib/crew/overseer';
import { typeOf } from '../../src/lib/crew/files';

const nameOf = (k: string) => ({ m1: 'Ama', m2: 'Kofi' } as Record<string, string>)[k] ?? k;

describe('overseer', () => {
  const convs = [{ id: 5, kind: 'dm', members: ['m1', 'm2'], msgs: [
    { id: 1, from: 'm1', ts: 10, gone: true, text: '' },
    { id: 2, from: 'm2', ts: 20, text: 'kind words', files: [{ n: 'a.pdf', url: '/api/crew/file/chat/x/a%20b.pdf' }] },
  ] }, { id: 6, kind: 'group', name: 'Quiet', members: ['m1'], msgs: [], ts: 5 }];
  const log = [
    { conv: 5, msg: 1, what: 'deleted', text: 'first words', files: [] },
    { conv: 5, msg: 2, what: 'edited', text: 'unkind words' },
    { conv: 5, msg: 3, what: 'deleted', from: 'm1', sent: 30, text: 'taken out altogether' },
  ];

  it('shows deleted and edited messages as they were first written', () => {
    const [c, quiet] = overseerView(convs, [], log, nameOf, 'crew');
    expect(c.name).toBe('Ama and Kofi');
    expect(c.msgs[0]).toMatchObject({ who: 'Ama', state: 'deleted', text: 'first words' });
    expect(c.msgs[1]).toMatchObject({ state: 'edited', text: 'kind words', versions: [{ text: 'unkind words' }] });
    expect(c.msgs[1].files![0].url).toBe('/api/admin/overseer?room=crew&file=chat%2Fx%2Fa%20b.pdf');
    expect(c.msgs[2]).toMatchObject({ state: 'deleted', text: 'taken out altogether' });
    // A chat nobody has written in yet is still listed.
    expect(quiet).toMatchObject({ name: 'Quiet', msgs: [] });
  });

  it('leaves out app-run groups until somebody writes in them', () => {
    expect(overseerView([], [{ id: 1, name: 'All members', all: true, members: [] }], [], nameOf, 'crew')).toEqual([]);
  });

  it('tags a group deleted before chats were kept', () => {
    const [c] = overseerView([{ id: 9, deleted: true }], [], [{ conv: 9, where: 'Old group', msg: 1, from: 'm1', sent: 1, what: 'deleted', text: 'hello' }], nameOf, 'crew');
    expect(c).toMatchObject({ name: 'Old group', tag: 'Deleted' });
    expect(c.msgs[0].text).toBe('hello');
  });

  it('keeps a deleted group and tags it, even when an old screen writes again', async () => {
    const store = new Map<string, any>();
    const db = { from: () => ({
      select: (cols: string) => {
        const all = async () => ({ data: [...store].map(([key, data]) => ({ key, data, version: 1 })), error: null });
        if (cols !== 'key, data') return { eq: (_: string, key: string) => ({ maybeSingle: async () => ({ data: store.has(key) ? { data: structuredClone(store.get(key)), version: 1 } : null, error: null }) }) };
        return all();
      },
      insert: async (row: any) => { store.set(row.key, row.data); return { error: null }; },
      update: (row: any) => ({ eq: (_: string, key: string) => ({ eq: () => ({ select: async () => { store.set(key, row.data); return { data: [{ key }], error: null }; } }) }) }),
    }) };
    const me = { key: 'm1', manages: true, staff: [] };
    const group = { id: 100, kind: 'group', name: 'Club', members: ['m1', 'm2'], by: 'm1', ts: 1, msgs: [{ id: 1, from: 'm1', ts: 1, text: 'hi' }] };
    store.set('chat:crew:100', structuredClone(group));
    expect(await saveChat(db, 'crew', me, [], { base: [group], next: [] }, true, new Date(5000))).toMatchObject({ ok: true });
    await saveChat(db, 'crew', me, [], { base: [], next: [{ ...group, msgs: [] }] }, true);
    expect((await chatFor(db, 'crew', me, [])).convs).toEqual([]);
    const [c] = overseerView([store.get('chat:crew:100')], [], store.get('chatlog:crew'), nameOf, 'crew');
    expect(c).toMatchObject({ name: 'Club', tag: 'Deleted', deleted: { by: 'Ama', at: 5000 } });
    expect(c.msgs[0]).toMatchObject({ text: 'hi', state: '' });
  });

  it('lets the main admin delete and put back messages, polls and chats', async () => {
    const store = new Map<string, any>();
    const db = { from: () => ({
      select: () => ({ eq: (_: string, key: string) => ({ maybeSingle: async () => ({ data: store.has(key) ? { data: structuredClone(store.get(key)), version: 1 } : null, error: null }) }) }),
      insert: async (row: any) => { store.set(row.key, row.data); return { error: null }; },
      update: (row: any) => ({ eq: (_: string, key: string) => ({ eq: () => ({ select: async () => { store.set(key, row.data); return { data: [{ key }], error: null }; } }) }) }),
    }) };
    const msg = { id: 7, from: 'm1', ts: 1, text: '', poll: { q: 'Lunch?', opts: [{ t: 'Yes', v: ['m2'] }] }, reacts: { x: ['m2'] } };
    store.set('chat:crew:100', { id: 100, kind: 'dm', members: ['m1', 'm2'], msgs: [structuredClone(msg)] });
    const me = { key: 's:Boss', name: 'Boss' }, chat = () => store.get('chat:crew:100');
    expect(await overseerAct(db, 'crew', { act: 'delete', conv: 100, msg: 7 }, me, [])).toEqual({ ok: true });
    expect(chat().msgs[0]).toMatchObject({ gone: true, removedBy: 'Boss', reacts: {} });
    let [c] = overseerView([chat()], [], store.get('chatlog:crew'), nameOf, 'crew');
    expect(c.msgs[0]).toMatchObject({ state: 'deleted', poll: { q: 'Lunch?', opts: [{ t: 'Yes', who: ['Kofi'] }] } });
    await overseerAct(db, 'crew', { act: 'restore', conv: 100, msg: 7 }, me, []);
    expect(chat().msgs[0]).toMatchObject(msg);
    expect(chat().msgs[0]).not.toHaveProperty("gone");
    await overseerAct(db, 'crew', { act: 'delete', conv: 100 }, me, [], 9);
    expect(chat().deleted).toEqual({ by: 's:Boss', at: 9 });
    await overseerAct(db, 'crew', { act: 'restore', conv: 100 }, me, []);
    expect(chat().deleted).toBeUndefined();
    expect((await overseerAct(db, 'crew', { act: 'delete', conv: 100 }, me, [100])).ok).toBe(false);
  });

  it('undoes a slip: an earlier version comes back, and a message is deleted for one person', async () => {
    const store = new Map<string, any>();
    const db = { from: () => ({
      select: () => ({ eq: (_: string, key: string) => ({ maybeSingle: async () => ({ data: store.has(key) ? { data: structuredClone(store.get(key)), version: 1 } : null, error: null }) }) }),
      insert: async (row: any) => { store.set(row.key, row.data); return { error: null }; },
      update: (row: any) => ({ eq: (_: string, key: string) => ({ eq: () => ({ select: async () => { store.set(key, row.data); return { data: [{ key }], error: null }; } }) }) }),
    }) };
    store.set('chat:crew:5', { id: 5, kind: 'dm', members: ['m1', 'm2'], msgs: [{ id: 1, from: 'm1', ts: 1, text: 'new words', edited: true }] });
    store.set('chatlog:crew', [{ conv: 5, msg: 1, what: 'edited', text: 'old words', at: 2 }]);
    store.set('chatme:crew:m2', { hid: ['5:2'] });
    const me = { key: 's:Boss', name: 'Boss' }, text = () => store.get('chat:crew:5').msgs[0].text;
    expect(await overseerAct(db, 'crew', { act: 'version', conv: 5, msg: 1, version: 0 }, me, [])).toEqual({ ok: true });
    expect(text()).toBe('old words');
    // Going back again: the words just replaced were saved too.
    await overseerAct(db, 'crew', { act: 'version', conv: 5, msg: 1, version: 1 }, me, []);
    expect(text()).toBe('new words');
  
    const seen = () => overseerView([store.get('chat:crew:5')], [], [], nameOf, 'crew', [], undefined, { m2: store.get('chatme:crew:m2') })[0].msgs[0].hiddenFor;
    await overseerAct(db, 'crew', { act: 'delete', conv: 5, msg: 1, person: 'm2' }, me, []);
    expect(store.get('chatme:crew:m2')).toEqual({ hid: ['5:2'], removed: ['5:1'] });
    expect(seen()).toEqual([{ k: 'm2', name: 'Kofi', admin: true }]);
    await overseerAct(db, 'crew', { act: 'restore', conv: 5, msg: 1, person: 'm2' }, me, []);
    expect(seen()).toEqual([]);
    // What they deleted for themselves shows as their own doing.
    store.set('chatme:crew:m2', { hid: ['5:1'] });
    expect(seen()).toEqual([{ k: 'm2', name: 'Kofi', admin: false }]);
    expect((await overseerAct(db, 'crew', { act: 'delete', conv: 5, msg: 1, person: 'm9' }, me, [])).ok).toBe(false);
  });

  it('accepts the voice note formats phones and computers record', () => {
    expect(typeOf('Voice note 0m05s.m4a')).toBe('audio/mp4');
    expect(typeOf('Voice note 0m05s.weba')).toBe('audio/webm');
  });
});
