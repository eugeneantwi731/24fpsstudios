// Answers to messages: what we send carries an address of its own, so that when the
// person hits reply their answer finds its way back under the same message.

import { saveStore } from './store';

export interface Message {
  id: number; at?: string; name: string; email: string; date?: string; body: string;
  state?: string; read?: boolean; replies?: any[];
}
export interface Ref { id: number; stamp: string }

const esc = (t: string) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
// Ids can be used again after a delete, so the address also says when the message came.
const stampOf = (m: { at?: string }) => (m.at ? Date.parse(m.at).toString(36) : '0');

export const replyAddress = (m: { id: number; at?: string }, domain: string) => `reply+${m.id}.${stampOf(m)}@${domain}`;

export function parseAddress(address: string): Ref | null {
  const found = /^reply\+(\d+)\.([a-z0-9]+)@/i.exec(address.trim());
  return found ? { id: Number(found[1]), stamp: found[2].toLowerCase() } : null;
}

/** What they last wrote, set under our answer so it does not arrive out of nowhere. */
export function quoted(m: Message): string {
  const theirs = [...(m.replies ?? [])].reverse().find((r) => r[5]);
  const [who, text, when] = theirs ? [theirs[0], theirs[1], theirs[2]] : [m.name, m.body, m.date ?? ''];
  // An email we started has nothing of theirs to show yet.
  if (!text) return '';
  return `<div style="margin:26px 0 0;padding:2px 0 2px 14px;border-left:3px solid #D9D6DE;font:500 14px/1.6 Arial,sans-serif;color:#6B6B73">
<p style="margin:0 0 8px;font-weight:700">${when ? `On ${esc(when)}, ` : ''}${esc(who)} wrote:</p>${esc(text).replace(/\n/g, '<br>')}</div>`;
}

/** Only what they typed this time: mail apps copy the earlier emails underneath. */
export function stripQuoted(text: string): string {
  const lines = String(text).replace(/\r/g, '').split('\n');
  const cut = lines.findIndex((line, i) =>
    /^\s*On .+wrote:\s*$/.test(line)
    || /^\s*On .+/.test(line) && /wrote:\s*$/.test(lines[i + 1] ?? '')
    || /^\s*-{2,}\s*(On .+wrote|Original Message|Forwarded message)\s*-{2,}/i.test(line));
  return (cut < 0 ? lines : lines.slice(0, cut)).filter((line) => !/^\s*>/.test(line)).join('\n').trim();
}

/** Puts their answer into the conversation. False when there is no such message. */
export async function addIncoming(db: any, ref: Ref, input: { name: string; text: string; files?: { n: string; key: string }[] }, now = new Date()): Promise<boolean> {
  const clean = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max).replace(/</g, '‹').replace(/>/g, '›');
  const text = clean(input.text, 8000);
  const files = input.files ?? [];
  if (!text && !files.length) return false;
  const when = now.toLocaleString('en-GB', { timeZone: 'Africa/Accra', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: row, error } = await db.from('admin_store').select('data, version').eq('key', 'messages').maybeSingle();
    if (error) throw new Error(error.message);
    const list: any[] = row?.data ?? [];
    const m = list.find((x) => x.id === ref.id && stampOf(x) === ref.stamp);
    if (!m) return false;
    const reply = [clean(input.name, 80) || m.name, text, when, false, files, true, now.toISOString()];
    const next = { ...m, replies: [...(m.replies ?? []), reply], state: 'new', read: false };
    const result = await saveStore(db, null, 'messages', [next, ...list.filter((x) => x !== m)], row.version);
    if (result.ok) return true;
  }
  throw new Error('The messages list kept changing.');
}
