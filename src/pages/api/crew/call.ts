import type { APIRoute } from 'astro';
import { callOp } from '../../../lib/crew/calls';
import { allConvs } from '../../../lib/crew/chat';
import { crewAutos } from '../../../lib/crew/chat-room';
import { actorFor, classroomFor } from '../../../lib/crew/roster';
import { readRow } from '../../../lib/admin/access';
import { push } from '../../../lib/crew/push';
import { later } from '../../../lib/crew/later';
import { audience } from '../../../lib/crew/events';
import { refuse, reply, setup, signedIn } from '../../../lib/crew/web';

export const prerender = false;

export const POST: APIRoute = async (ctx) => {
  const me = await signedIn(ctx);
  if (!me) return refuse('Sign in again.', 401);
  const op: any = await ctx.request.json().catch(() => null);
  if (!op || typeof op.do !== 'string') return refuse('That did not work.');
  const { env, db } = setup(ctx.locals);
  // Open screens ask every few seconds, so who this is in chat is worked out once an hour.
  const cache = `callkey:${me.id}`;
  let mine: { key: string; name: string } | null = JSON.parse((await env?.SESSIONS?.get(cache)) ?? 'null');
  if (!mine) {
    const { viewer } = await classroomFor(db, me, new Date());
    mine = { key: actorFor(viewer).key, name: viewer.name || `${me.first} ${me.last}`.trim() };
    await env?.SESSIONS?.put(cache, JSON.stringify(mine), { expirationTtl: 3600 });
  }
  const find = async (conv: number) => {
    const { people } = await classroomFor(db, me, new Date());
    const grads = (await readRow(db, 'grad')) ?? {};
    return (await allConvs(db, 'crew', await crewAutos(db, people, grads))).find((c) => c.id === conv);
  };
  const res = await callOp(db, env, 'crew', mine.key, op, { name: mine.name, find });
  if (!res.ok) return reply({ error: res.error }, 200);
  const { notify, ...body } = res;
  // Their phones ring even when Crew is closed, if they asked for chat notifications.
  if (notify?.length) {
    const caller = mine.name;
    await later(ctx.locals, (async () => {
      const who = await audience(db);
      await Promise.all(notify.map(async (k: string) => {
        const account = who.accountOf(who.find(k));
        if (account?.prefs?.push?.chat) await push(env, db, account.id, { title: `${caller} is calling you on Crew`, url: '/#messages' });
      }));
    })());
  }
  return reply(body);
};
