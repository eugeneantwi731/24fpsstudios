import type { APIRoute } from 'astro';
import { actorFor, classroomFor, screenFor } from '../../../lib/crew/roster';
import { current, recipients, runOp, saveGroup } from '../../../lib/crew/classroom';
import { afterClass, afterComment, afterDues, afterProductions, audience, tell } from '../../../lib/crew/events';
import { later } from '../../../lib/crew/later';
import { push } from '../../../lib/crew/push';
import { chatNotes } from '../../../lib/crew/chat-push';
import { listClasses } from '../../../lib/crew/classroom';
import { readBooks } from '../../../lib/crew/dues';
import { announceOp, listAnnounce } from '../../../lib/crew/announce';
import { membersOp } from '../../../lib/crew/members';
import { saveBooks } from '../../../lib/crew/dues';
import { chatCall, chatKey, crewAutos } from '../../../lib/crew/chat-room';
import { toFeed } from '../../../lib/crew/to-feed';
import { saveProductions } from '../../../lib/crew/productions';
import { changeRow, readRow } from '../../../lib/admin/access';
import { refuse, reply, setup, signedIn } from '../../../lib/crew/web';

export const prerender = false;

export const POST: APIRoute = async (ctx) => {
  const me = await signedIn(ctx);
  if (!me) return refuse('Sign in again.', 401);
  const op: any = await ctx.request.json().catch(() => null);
  if (!op || typeof op.op !== 'string') return refuse('That did not work.');
  const { env, db } = setup(ctx.locals);
  const now = new Date();
  const { viewer, people, challenges } = await classroomFor(db, me, now);
  // The bell: what this person has had and opened, kept so it follows them between devices.
  if (op.op === 'ntf') {
    const data = { seen: op.ntf?.seen ?? {}, log: Array.isArray(op.ntf?.log) ? op.ntf.log.slice(0, 80) : [] };
    if (JSON.stringify(data).length > 150_000) return refuse('That did not work.');
    await changeRow(db, `ntf:${me.id}`, () => data);
    return reply({ ok: true });
  }

  if (op.op === 'chat') {
    const actor = actorFor(viewer);
    const grads = (await readRow(db, 'grad')) ?? {};
    const res: any = await chatCall(db, env, 'crew', { key: actor.key, manages: actor.co, staff: people.filter((p) => p.staff).map(chatKey) },
      await crewAutos(db, people, grads, now), op, actor.co);
    if (!res.ok) return reply({ error: res.error }, 200);
    const { sent, ...body } = res;
    // Their phones are told, if they asked for chat notifications, and can answer from there.
    if (sent?.length) await later(ctx.locals, (async () => {
      const who = await audience(db);
      const notes = chatNotes(sent, actor.key, viewer.name || `${me.first} ${me.last}`.trim(), who.people.map(chatKey));
      await Promise.all(notes.map(async ({ to, note }) => {
        const account = who.accountOf(who.find(to));
        if (account?.prefs?.push?.chat) await push(env, db, account.id, note);
      }));
    })());
    return reply(body);
  }

  // 'list' only reads; groups are their own row.
  const books = op.op === 'dues' ? await readBooks(db) : null;
  const beforeClass = challenges.find((c) => c.id === Number(op.id ?? op.c?.id));
  const res: { ok: boolean; id?: number; error?: string } = op.op === 'list' ? { ok: true }
    : op.op === 'group' ? await saveGroup(db, viewer, op, people, now)
    : op.op === 'pj' ? await saveProductions(db, op.base, op.next, actorFor(viewer))
    : op.op === 'dues' ? await saveBooks(db, op.base ?? {}, op.next ?? {}, actorFor(viewer))
    : op.op === 'to-feed' ? await toFeed(db, viewer, Number(op.id), Number(op.sub), people, now)
    : op.op.startsWith('mb-') ? await membersOp(db, viewer, op, people, now)
    : op.op.startsWith('ann-') ? await announceOp(db, viewer, op, people, now) : await runOp(db, viewer, op, people, now);
  if (!res.ok) return refuse(res.error!);

  // Who needs to hear about it. The change is already saved; email trouble is only logged.
  const actor = actorFor(viewer);
  const note = (res as any).note;
  if (note?.mail) {
    await later(ctx.locals, audience(db, now).then((who) => Promise.all(who.people
      .filter((p) => p.uid !== viewer.uid && (note.aud === 'all' || note.to.includes(p.uid)))
      .map((p) => tell(env, db, who, p.uid, 'announcement', { by: viewer.name, html: note.text, words: note.text.replace(/<[^>]*>|&nbsp;/g, ' ').trim() })))));
  }
  if (op.op === 'ann-comment') {
    const commented = (await listAnnounce(db)).find((a) => a.id === Number(op.id));
    if (commented) await later(ctx.locals, afterComment(env, db, commented, viewer.uid));
  }
  if (op.op === 'pj') await later(ctx.locals, afterProductions(env, db, (res as any).before, (res as any).after, actor.key));
  if (books) await later(ctx.locals, afterDues(env, db, books, (res as any).books, actor.key));
  if (['save', 'state', 'feedback'].includes(op.op)) {
    const id = Number(res.id ?? op.id ?? op.c?.id);
    await later(ctx.locals, listClasses(db, now).then((all) => afterClass(env, db, beforeClass, all.find((c) => c.id === id), now)));
  }

  let reminded: number | undefined;
  if (op.op === 'remind') {
    const found = challenges.find((c) => c.id === Number(op.id));
    const c = found && current(found, now);
    if (c && c.state === 'live') {
      const who = await audience(db, now);
      const waiting = recipients(c, who.people).filter((p) => !c.exc[p.uid] && !c.subs.some((s) => s.m === p.uid) && who.accountOf(p));
      await later(ctx.locals, Promise.all(waiting.map((p) => tell(env, db, who, p.uid, 'due', { title: c.title, due: c.due, soon: false }))));
      reminded = waiting.length;
    } else reminded = 0;
  }
  const { viewer: _, ...screen } = await screenFor(db, me, now);
  return reply({ ok: true, id: res.id, reminded, ...screen });
};
