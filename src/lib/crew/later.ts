// Runs something after the answer has gone, so nobody waits on an email.
export async function later(locals: any, work: Promise<unknown>) {
  const safe = work.catch((err) => console.error('[later]', err));
  const wait = locals?.runtime?.ctx?.waitUntil;
  if (wait) locals.runtime.ctx.waitUntil(safe);
  else await safe;
}
