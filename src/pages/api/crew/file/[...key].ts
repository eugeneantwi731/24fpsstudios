import type { APIRoute } from 'astro';
import { actorFor, classroomFor } from '../../../../lib/crew/roster';
import { canOpen } from '../../../../lib/crew/classroom';
import { announceKeys, listAnnounce } from '../../../../lib/crew/announce';
import { booksFor, duesKeys, readBooks } from '../../../../lib/crew/dues';
import { chatFor, chatKeys } from '../../../../lib/crew/chat';
import { chatKey, crewAutos } from '../../../../lib/crew/chat-room';
import { readRow } from '../../../../lib/admin/access';
import { productionKeys, productionsFor, readProductions } from '../../../../lib/crew/productions';
import { serveFile } from '../../../../lib/crew/serve';
import { refuse, setup, signedIn } from '../../../../lib/crew/web';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  const me = await signedIn(ctx);
  if (!me) return refuse('Sign in again.', 401);
  const { env, db } = setup(ctx.locals);
  const key = String(ctx.params.key);
  const { viewer, people, challenges } = await classroomFor(db, me);
  const inChat = async () => {
    const actor = actorFor(viewer), staff = people.filter((p) => p.staff).map(chatKey);
    const autos = await crewAutos(db, people, (await readRow(db, 'grad')) ?? {});
    return chatKeys((await chatFor(db, 'crew', { key: actor.key, manages: actor.co, staff }, autos)).convs).includes(key);
  };
  if (!canOpen(challenges, viewer, key, people) && !announceKeys(await listAnnounce(db), viewer).includes(key)
    && !productionKeys(productionsFor(await readProductions(db), actorFor(viewer))).includes(key)
    && !duesKeys(booksFor(await readBooks(db), actorFor(viewer))).includes(key)
    && !(await inChat())) return refuse('Not found.', 404);
  return serveFile(env?.PRIVATE, key, ctx.request);
};
