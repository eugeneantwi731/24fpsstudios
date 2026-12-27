// Who signed in, when they were last there and when they signed out, for the main
// admin. No addresses or places are kept, only the browser and kind of machine.

import { changeRow } from './access';

export type Kind = 'admin' | 'crew';
export interface Visit { sid: string; in: string | null; last: string; out?: string; device: string }
export interface Activity { kind: Kind; id: string; last: string; visits: Visit[] }

const KEEP = 30, DAYS = 90, EVERY = 120;

export function device(ua: string): string {
  const browser = /Edg/.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'A browser';
  const machine = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'an unknown device';
  return `${browser} on ${machine}`;
}

export async function record(db: any, kind: Kind, id: string, sid: string, event: 'in' | 'seen' | 'out', ua: string, now = new Date()) {
  const at = now.toISOString(), since = new Date(now.getTime() - DAYS * 86_400_000).toISOString();
  await changeRow(db, `seen:${kind}:${id}`, (stored: Activity | undefined) => {
    let visits = (stored?.visits ?? []).filter((v) => v.last >= since).map((v) => ({ ...v }));
    let visit = visits.find((v) => v.sid === sid);
    if (!visit) visits = [(visit = { sid, in: event === 'in' ? at : null, last: at, device: device(ua) }), ...visits].slice(0, KEEP);
    visit.last = at;
    if (event === 'out') visit.out = at;
    return { kind, id, last: at, visits };
  });
}

/** Records without ever getting in the way: a failure here must not stop a sign-in. */
export async function note(env: any, db: any, kind: Kind, id: string, token: string, event: 'in' | 'seen' | 'out', request: Request) {
  try {
    const sid = token.slice(0, 8);
    // While someone is working, once every couple of minutes is enough.
    if (event === 'seen') {
      if (await env.SESSIONS.get(`seen:${sid}`)) return;
      await env.SESSIONS.put(`seen:${sid}`, '1', { expirationTtl: EVERY });
    }
    await record(db, kind, id, sid, event, request.headers.get('user-agent') ?? '');
  } catch (e) {
    console.error('[activity]', e);
  }
}

export async function listActivity(db: any): Promise<Activity[]> {
  const { data, error } = await db.from('admin_store').select('key, data');
  if (error) throw new Error(error.message);
  return (data ?? []).filter((r: any) => r.key.startsWith('seen:')).map((r: any) => r.data);
}
