// Answering a chat from its notification, marking chats unread, and who is told of a new message.
import { expect, it } from 'vitest';
import { fakeDb } from '../admin/fakes';
import { saveChat } from '../../src/lib/crew/chat';
import { chatCall } from '../../src/lib/crew/chat-room';
import { chatNotes } from '../../src/lib/crew/chat-push';

const ama = { key: 'm1', manages: true, staff: [] }, kofi = { key: 'm2', manages: false, staff: [] };

async function setup() {
  const db = fakeDb();
  const dm = { id: 20, kind: 'dm', members: ['m1', 'm2'], msgs: [{ id: 1, from: 'm1', text: 'Are you coming?', ts: 1, read: ['m1'] }] };
  await saveChat(db, 'crew', ama, [], { base: [], next: [dm] }, true);
  const as = (me: typeof ama, op: Record<string, unknown>) => chatCall(db, {}, 'crew', me, [], op, me.manages) as Promise<any>;
  return { db, as };
}

it('sends a reply typed into the notification and reads the chat', async () => {
  const { as } = await setup();
  const res = await as(kofi, { act: 'reply', conv: 20, text: 'Yes <soon>' });
  expect(res.ok).toBe(true);
  expect(res.sent).toHaveLength(1);
  const msgs = (await as(ama, { act: 'all' })).convs[0].msgs;
  expect(msgs.map((m: any) => [m.from, m.text])).toEqual([['m1', 'Are you coming?'], ['m2', 'Yes &lt;soon&gt;']]);
  expect(msgs[0].read).toContain('m2');
});

it('takes no reply from someone outside the chat, or an empty one', async () => {
  const { as } = await setup();
  expect((await as({ key: 'm3', manages: false, staff: [] }, { act: 'reply', conv: 20, text: 'Hi' })).ok).toBe(false);
  expect((await as(kofi, { act: 'reply', conv: 20, text: '   ' })).ok).toBe(false);
});

it('remembers which chats a person marked unread', async () => {
  const { as } = await setup();
  await as(kofi, { act: 'save', base: [], next: [], unr: [20] });
  expect((await as(kofi, { act: 'all' })).unr).toEqual([20]);
  expect((await as(ama, { act: 'all' })).unr).toEqual([]);
});

it('tells the others in a chat about a new message, but not those who muted it', () => {
  const msg = { id: 2, from: 'm1', text: '<p>Call time is <b>6</b></p>' };
  const conv = { id: 30, kind: 'group', name: 'Editors', members: ['m1', 'm2', 'm3', 'm4'], muted: ['m3'], left: ['m4'] };
  expect(chatNotes([{ conv, msgs: [msg] }], 'm1', 'Ama', ['m1', 'm2', 'm3', 'm4'])).toEqual([
    { to: 'm2', note: { title: 'Ama · Editors', body: 'Call time is 6', url: '/#messages', conv: 30 } },
  ]);
});

it('lets nobody archive or leave the chat for everyone', async () => {
  const db = fakeDb(), autos = [{ id: 1, name: 'All members', all: true, members: [] }];
  const as = (op: Record<string, unknown>) => chatCall(db, {}, 'crew', kofi, autos, op, false) as Promise<any>;
  await as({ act: 'save', base: [], next: [], arch: [1, 20] });
  expect((await as({ act: 'all' })).arch).toEqual([20]);
  const base = (await as({ act: 'all' })).convs, next = structuredClone(base);
  next[0].left = ['m2'];
  expect((await as({ act: 'save', base, next })).ok).toBe(false);
});

it('says what was sent when a notification has no words to show', () => {
  const body = (m: Record<string, unknown>) => chatNotes([{ conv: { id: 20, kind: 'dm', members: ['m1', 'm2'] }, msgs: [{ from: 'm1', text: '', ...m }] }], 'm1', 'Ama', [])[0].note.body;
  expect(body({ files: [{ n: 'Voice note 1m05s.weba' }] })).toBe('🎤 Voice note 1:05');
  expect(body({ img: [{ n: 'a.png' }] })).toBe('📷 Photo');
  expect(body({ files: [{ n: 'clip.mp4' }] })).toBe('🎥 Video');
  expect(body({ files: [{ n: 'plan.pdf' }] })).toBe('📎 plan.pdf');
});
