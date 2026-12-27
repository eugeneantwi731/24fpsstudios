import { describe, expect, it } from 'vitest';
import { addIncoming, parseAddress, quoted, replyAddress, stripQuoted } from '../../src/lib/admin/replies';
import { fakeDb } from './fakes';

const message = { id: 4, at: '2026-12-25T10:00:00.000Z', name: 'Ama', email: 'ama@example.test', subject: 'Hi', date: '25 Dec 2026, 10:00 am', body: 'Can we visit <soon>?', state: 'replied', read: true, replies: [] as any[] };
const db = () => fakeDb({ admin_store: [{ key: 'messages', version: 3, data: [{ ...message, id: 9, replies: [] }, { ...message, replies: [] }] }] });

describe('reply addresses', () => {
  it('carries the message it belongs to, and reads it back', () => {
    const address = replyAddress(message, 'reply.24fpsstudios.com');
    expect(address).toMatch(/^reply\+4\.[a-z0-9]+@reply\.24fpsstudios\.com$/);
    expect(parseAddress(address)).toEqual({ id: 4, stamp: address.split('.')[0] && address.slice('reply+4.'.length).split('@')[0] });
    expect(parseAddress('info@24fpsstudios.com')).toBeNull();
  });
});

describe('what we send', () => {
  it('shows what they wrote under our answer, with no markup of theirs', () => {
    const html = quoted(message);
    expect(html).toContain('Ama wrote');
    expect(html).toContain('Can we visit &lt;soon&gt;?');
    expect(html).not.toContain('<soon>');
  });
  it('quotes nothing on an email we started', () => {
    expect(quoted({ ...message, body: '' })).toBe('');
  });
  it('quotes their latest answer once they have written back', () => {
    const html = quoted({ ...message, replies: [['Kofi', 'Yes', 'Today'], ['Ama', 'Friday then?', '26 Dec', false, [], true]] });
    expect(html).toContain('Friday then?');
    expect(html).not.toContain('Can we visit');
  });
});

describe('what comes back', () => {
  it('drops the earlier text a mail app copies underneath', () => {
    expect(stripQuoted('Friday works.\n\nOn Fri, 25 Dec 2026 at 10:00, 24fps <info@24fpsstudios.com> wrote:\n> Come over')).toBe('Friday works.');
    expect(stripQuoted('Sure\n---- On Fri, 25 Dec 2026 24fps wrote ----\nCome over')).toBe('Sure');
    expect(stripQuoted('Ok\n> old\n> older')).toBe('Ok');
    expect(stripQuoted('See you\n-----Original Message-----\nFrom: 24fps')).toBe('See you');
  });
  it('puts the answer under their message, marked new, at the top', async () => {
    const store = db();
    const stamp = parseAddress(replyAddress(message, 'r.test'))!.stamp;
    expect(await addIncoming(store, { id: 4, stamp }, { name: 'Ama O', text: 'Friday <ok>' })).toBe(true);
    const [first] = store.tables.admin_store[0].data;
    expect(first.id).toBe(4);
    expect([first.state, first.read]).toEqual(['new', false]);
    expect(first.replies[0].slice(0, 2)).toEqual(['Ama O', 'Friday ‹ok›']);
    expect(first.replies[0][5]).toBe(true);
    expect(store.tables.admin_store[0].version).toBe(4);
  });
  it('leaves everything alone for a message that is gone or a made-up stamp', async () => {
    const store = db();
    expect(await addIncoming(store, { id: 77, stamp: 'x' }, { name: 'A', text: 'hi' })).toBe(false);
    expect(await addIncoming(store, { id: 4, stamp: 'wrong' }, { name: 'A', text: 'hi' })).toBe(false);
    expect(store.tables.admin_store[0].version).toBe(3);
  });
});
