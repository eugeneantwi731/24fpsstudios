// The main admin's read-only record of every chat, private ones included.
// Nothing leaves it: what was deleted or edited is tagged and shown as first written.

import { changeRow, readRow } from '../admin/access';
import { bump, keepWhole, type Room } from './chat';

type Row = Record<string, any>;

/** Attachments are fetched through the Overseer route, which checks who is asking. */
export const overseerUrl = (url: unknown, room: string): string => {
  const m = /^\/api\/(?:crew|admin\/chat)\/file\/(.+)$/.exec(String(url ?? ''));
  return m ? `/api/admin/overseer?room=${room}&file=${encodeURIComponent(m[1].split('/').map(decodeURIComponent).join('/'))}` : '';
};

const PICTURE = /\.(png|jpe?g|gif|webp|avif)$/i;

/** A message as it was before it was deleted, from the newest saved copy of it. */
export function original(m: Row, copies: Row[]): Row {
  const whole = [...copies].reverse().find((x) => x.full)?.full;
  const { gone: _g, removedBy: _r, ...rest } = m;
  if (whole) return { ...rest, ...whole };
  // Older copies kept only the words and the attachments.
  const last = copies[copies.length - 1];
  const files: Row[] = last?.files ?? [];
  return {
    ...rest, text: last?.text ?? '',
    img: files.filter((f) => PICTURE.test(f.n)).map((f) => ({ n: f.n, src: f.url })),
    files: files.filter((f) => !PICTURE.test(f.n)),
  };
}

/** The line the app shows when the people in a group change. */
function notice(m: Row, nameOf: (key: string) => string): string {
  if (!m.ev) return String(m.text ?? '');
  const who = (m.who ?? []).map(nameOf).join(', ');
  return m.ev === 'left' ? `${who} left` : `${nameOf(m.by)} ${m.ev === 'add' ? 'added' : 'removed'} ${who}`;
}

export function overseerView(stored: Row[], autos: Row[], log: Row[], nameOf: (key: string) => string, room: string, reports: Row[] = [], photoOf: (key: string) => string = () => '', own: Record<string, Row> = {}, everyone: string[] = []) {
  const ids = new Set<number>([...stored.map((c) => c.id), ...autos.map((a) => a.id), ...log.map((x) => x.conv)]);
  return [...ids].flatMap((id) => {
    const kept = stored.find((c) => c.id === id), auto = autos.find((a) => a.id === id);
    const logged = log.filter((x) => x.conv === id);
    const c: Row = { kind: 'group', msgs: [], ...kept, ...auto };
    const have = (c.msgs ?? []) as Row[];
    // A message no longer in the chat is rebuilt from the copy saved when it was removed.
    const lost: Row[] = logged.filter((x, i) => x.what !== 'edited' && !have.some((m) => m.id === x.msg) && logged.findIndex((y) => y.msg === x.msg && y.what !== 'edited') === i)
      .map((x) => ({ id: x.msg, from: x.from, ts: x.sent, gone: true }));
    const all = [...have, ...lost].sort((a, b) => a.ts - b.ts);
    const url = (u: unknown) => overseerUrl(u, room) || (/^https:\/\//.test(String(u)) ? String(u) : '');
    const msgs = all.map((now) => {
      if (now.sys) return { id: now.id, sys: true, ts: now.ts, text: notice(now, nameOf) };
      const copies = logged.filter((x) => x.msg === now.id);
      const m = now.gone ? original(now, copies) : now;
      // Each edit saved the words it replaced, so every version is here, oldest first.
      const edits = copies.filter((x) => x.what === 'edited');
      const reply = m.reply ? all.find((x) => x.id === m.reply) : undefined;
      const P = m.poll, E = m.event;
      return {
        id: now.id, ts: now.ts, from: now.from, who: nameOf(now.from),
        state: now.gone ? 'deleted' : edits.length ? 'edited' : '', photo: photoOf(now.from),
        // Who no longer sees it, and whether they did that themselves. Once it is gone for everyone this stops mattering.
        hiddenFor: now.gone ? [] : Object.entries(own).flatMap(([k, mine]) => {
          const line = `${id}:${now.id}`;
          const admin = !!mine.removed?.includes(line);
          return admin || mine.hid?.includes(line) ? [{ k, name: nameOf(k), admin }] : [];
        }),
        deletedBy: now.gone ? nameOf([...copies].reverse().find((x) => x.what === 'deleted')?.by ?? now.from) : '',
        removedBy: now.gone && now.removedBy ? String(now.removedBy) : '',
        reported: reports.some((r) => r.conv === id && r.msg === now.id),
        text: String(m.text ?? ''),
        versions: edits.map((x) => ({ text: String(x.text ?? ''), until: x.at as number })),
        files: [...(m.img ?? []).map((i: Row) => ({ n: String(i.n ?? 'photo'), url: url(i.src), pic: true })), ...(m.files ?? []).map((f: Row) => ({ n: String(f.n ?? 'file'), url: url(f.url), pic: false }))],
        // A poll with hidden votes stays hidden here too.
        poll: P && { q: String(P.q), closed: !!P.closed, anon: !!P.anon, voters: new Set(P.opts.flatMap((o: Row) => o.v)).size, opts: P.opts.map((o: Row) => ({ t: String(o.t), n: o.v.length, who: P.anon ? [] : o.v.map(nameOf) })) },
        event: E && { title: String(E.title), date: String(E.date), time: String(E.time), where: String(E.where ?? ''), details: String(E.details ?? ''), going: (E.going ?? []).map(nameOf), no: (E.no ?? []).map(nameOf), came: (E.came ?? []).map((x: Row) => nameOf(x.k)) },
        card: m.item && { label: String(m.item.label ?? ''), title: String(m.item.title ?? ''), sub: String(m.item.sub ?? '') },
        fwd: m.fwd ? String(m.fwd.from ?? '') : undefined,
        quote: m.pq ? { who: `${m.pq.name} in ${m.pq.where}`, text: String(m.pq.text ?? '') } : reply ? { who: nameOf(reply.from), text: reply.gone ? 'A deleted message' : String(reply.text ?? '') } : undefined,
        reacts: Object.entries((m.reacts ?? {}) as Record<string, string[]>).filter(([, v]) => v.length).map(([e, v]) => ({ e, who: v.map(nameOf) })),
      };
    });
    const count = msgs.filter((m) => !m.sys).length;
    // A group the app looks after counts as a chat once somebody writes in it.
    if (!count && (auto || c.appRun)) return [];
    const people: string[] = c.all ? [] : (c.members ?? []).map(nameOf);
    const name = c.kind === 'dm' ? people.join(' and ') : String(c.name ?? logged[0]?.where ?? 'Deleted group');
    // An old deletion kept only the messages, so there is nothing to put back.
    const whole = !!kept && !!(kept.msgs ?? kept.members);
    return [{
      id, room, name, count,
      photo: c.kind === 'dm' ? photoOf(c.members?.[0]) : url(c.photo),
      kind: c.kind === 'dm' ? 'One-to-one' : 'Group',
      // Who sits on the right of a one-to-one chat.
      right: c.kind === 'dm' ? String(c.members?.[1] ?? '') : '',
      // Everyone in the chat, for deleting a message for one of them.
      members: ((c.all ? everyone : c.members ?? []) as string[]).map((k) => ({ k, name: nameOf(k), photo: photoOf(k) })),
      tag: kept?.deleted ? 'Deleted' : c.appRun && !auto ? 'Removed' : '',
      deleted: kept?.deleted?.by ? { by: nameOf(kept.deleted.by), at: kept.deleted.at as number } : null,
      // Groups the app looks after come back by themselves, so only their messages can be deleted.
      can: kept?.deleted ? (whole ? 'restore' : '') : whole && !auto && !c.appRun ? 'delete' : '',
      people,
      last: msgs.length ? msgs[msgs.length - 1].ts : (c.ts ?? 0),
      msgs,
    }];
  }).sort((a, b) => b.last - a.last);
}

/** Every report in one chat room, with who it is about. */
export function overseerReports(reports: Row[], off: string[], convs: Row[], nameOf: (key: string) => string, room: string) {
  return reports.map((r) => {
    const from = String(convs.find((c) => c.id === r.conv)?.msgs.find((m: Row) => m.id === r.msg)?.from ?? '');
    return {
      room, id: r.id as number, conv: r.conv as number, msg: r.msg as number, ts: r.ts as number, note: String(r.note ?? ''), state: String(r.state),
      by: nameOf(r.by), about: from ? nameOf(from) : 'Someone',
      canOff: !!from && canTurnOff(room, from), isOff: off.includes(from),
    };
  });
}

// Staff are filed under their name in Crew, and everyone in the admin chat is staff.
const canTurnOff = (room: string, key: string) => room === 'crew' && !key.startsWith('s:');

/** The Super admin handles a report: dismiss it, open it again, remove the message, or turn chat off or on. */
export async function overseerReport(db: any, room: Room, op: { report: number; do: string }, actor: { key: string; name: string }, autoIds: number[], now = Date.now()): Promise<{ ok: true } | { ok: false; error: string }> {
  const no = { ok: false as const, error: 'That cannot be done for this one.' };
  const report: Row | undefined = ((await readRow(db, `chatctl:${room}`)) as Row | undefined)?.reports?.find((r: Row) => r.id === op.report);
  if (!report || !['dismiss', 'open', 'remove', 'off', 'on'].includes(op.do)) return no;
  const chat = (await readRow(db, `chat:${room}:${report.conv}`)) as Row | undefined;
  const from = String(chat?.msgs?.find((m: Row) => m.id === report.msg)?.from ?? '');
  if (op.do === 'remove') {
    const done = await overseerAct(db, room, { act: 'delete', conv: report.conv, msg: report.msg }, actor, autoIds, now);
    if (!done.ok) return done;
  } else if ((op.do === 'off' || op.do === 'on') && !(from && canTurnOff(room, from))) return no;
  const state = ({ dismiss: 'dismissed', open: 'open', remove: 'removed', off: 'off' } as Row)[op.do];
  await changeRow(db, `chatctl:${room}`, (stored: Row) => {
    const off: string[] = (stored.off ?? []).filter((k: string) => (op.do !== 'on' && op.do !== 'off') || k !== from);
    return { ...stored, off: op.do === 'off' ? [...off, from] : off, reports: stored.reports.map((r: Row) => (r.id === op.report && state ? { ...r, state } : r)) };
  });
  await bump(db, room);
  return { ok: true };
}

/** Who called who, newest first. */
export function overseerCalls(log: Row[], nameOf: (key: string) => string, room: string, photoOf: (key: string) => string = () => '') {
  return log.map((c) => ({
    room, id: String(c.id), at: c.at as number, video: !!c.video,
    from: nameOf(c.by), photo: photoOf(c.by),
    to: c.to === 'all' ? ['Everyone'] : ((c.to ?? []) as string[]).map(nameOf),
    group: c.dm ? '' : String(c.title ?? ''),
    answered: ((c.joined ?? []) as string[]).filter((k) => k !== c.by).map(nameOf),
    seconds: Math.round((c.ms ?? 0) / 1000),
    state: c.ms ? 'answered' : c.why === 'declined' ? 'declined' : 'missed',
  })).sort((a, b) => b.at - a.at);
}

export interface Act { act: 'delete' | 'restore' | 'version'; conv: number; msg?: number; version?: number; person?: string }

/** The Super admin deletes or puts back a chat, or a message for one person or for everyone. */
export async function overseerAct(db: any, room: Room, op: Act, actor: { key: string; name: string }, autoIds: number[], now = Date.now()): Promise<{ ok: true } | { ok: false; error: string }> {
  const no = { ok: false as const, error: 'That cannot be done for this one.' };
  if (!['delete', 'restore', 'version'].includes(op.act) || !Number.isSafeInteger(op.conv)) return no;
  const key = `chat:${room}:${op.conv}`;
  const chat: Row | undefined = (await readRow(db, key)) ?? undefined;
  if (!chat || !(chat.msgs ?? chat.members)) return no;
  if (op.person !== undefined) {
    const there: Row | undefined = (chat.msgs ?? []).find((m: Row) => m.id === op.msg);
    // A group everyone is in keeps no list of its members.
    if (op.act === 'version' || !there || there.gone || there.sys || !(chat.all || chat.members?.includes(op.person))) return no;
    const line = `${op.conv}:${op.msg}`, without = (list: string[] = []) => list.filter((h) => h !== line);
    await changeRow(db, `chatme:${room}:${op.person}`, (mine: Row | undefined) => ({
      ...mine, hid: without(mine?.hid),
      removed: op.act === 'delete' ? [...without(mine?.removed), line] : without(mine?.removed),
    }));
  } else if (op.act === 'version') {
    const there: Row | undefined = (chat.msgs ?? []).find((m: Row) => m.id === op.msg);
    const log: Row[] = (await readRow(db, `chatlog:${room}`)) ?? [];
    const wanted = log.filter((x) => x.conv === op.conv && x.msg === op.msg && x.what === 'edited')[op.version ?? -1];
    if (!there || there.gone || chat.deleted || !wanted) return no;
    // The words being replaced are saved first, so nothing is lost by going back.
    await changeRow(db, `chatlog:${room}`, (l: Row[] | undefined) => [...(l ?? []), { conv: op.conv, where: chat.name ?? 'a one-to-one chat', msg: there.id, from: there.from, by: actor.key, what: 'edited', text: there.text ?? '', files: [], sent: there.ts, at: now }]);
    await changeRow(db, key, (c: Row) => ({ ...c, msgs: c.msgs.map((m: Row) => (m.id === op.msg ? { ...m, text: wanted.text, edited: true } : m)) }));
  } else if (op.msg === undefined) {
    if (autoIds.includes(op.conv) || chat.appRun) return no;
    await changeRow(db, key, (c: Row) => {
      const { deleted: _d, ...rest } = c;
      return op.act === 'delete' ? { ...rest, deleted: { by: actor.key, at: now } } : rest;
    });
  } else {
    const log: Row[] = (await readRow(db, `chatlog:${room}`)) ?? [];
    const copies = log.filter((x) => x.conv === op.conv && x.msg === op.msg);
    const there: Row | undefined = (chat.msgs ?? []).find((m: Row) => m.id === op.msg);
    if (op.act === 'delete') {
      if (!there || there.gone || there.sys) return no;
      const files = [...(there.img ?? []).map((g: Row) => ({ n: g.n, url: g.src })), ...(there.files ?? []).map((f: Row) => ({ n: f.n, url: f.url }))].filter((f) => !String(f.url ?? '').startsWith('data:'));
      // The copy is saved first, so a message is never lost half way.
      await changeRow(db, `chatlog:${room}`, (l: Row[] | undefined) => [...(l ?? []), { conv: op.conv, where: chat.name ?? 'a one-to-one chat', msg: there.id, from: there.from, by: actor.key, what: 'deleted', text: there.text ?? '', files, sent: there.ts, at: now, full: keepWhole(there) }]);
    } else if (there ? !there.gone : !copies.length) return no;
    await changeRow(db, key, (c: Row) => {
      const msgs: Row[] = [...(c.msgs ?? [])];
      const i = msgs.findIndex((m) => m.id === op.msg);
      if (op.act === 'delete') {
        msgs[i] = { ...msgs[i], gone: true, removedBy: actor.name, text: '', img: [], files: [], reacts: {} };
        return { ...c, msgs, pins: (c.pins ?? []).filter((x: number) => x !== op.msg) };
      }
      const last = copies[copies.length - 1];
      const back = original(i < 0 ? { id: op.msg, from: last.from, ts: last.sent, read: [last.from] } : msgs[i], copies);
      if (i < 0) msgs.push(back); else msgs[i] = back;
      return { ...c, msgs: msgs.sort((a, b) => a.ts - b.ts) };
    });
  }
  await bump(db, room);
  return { ok: true };
}
