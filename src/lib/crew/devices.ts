// Where an account is signed in, so its owner can see each device and sign it out.

import { changeRow, readRow } from '../admin/access';
import { device } from '../admin/activity';
import { LONG_SESSION } from '../admin/sessions';

interface Device { n: number; sid: string; dev: string; near: string; at: string; out?: boolean }
const key = (id: string) => `dev:${id}`;
const STALE = 5 * 60_000;

const fresh = (list: Device[], now: Date) => list.filter((d) => now.getTime() - Date.parse(d.at) < LONG_SESSION * 1000);

/** Notes that this session is in use. False once someone has signed it out. */
export async function seenDevice(db: any, id: string, sid: string, ua: string, near: string, now = new Date()): Promise<boolean> {
  const stored: Device[] = (await readRow(db, key(id))) ?? [];
  const have = stored.find((d) => d.sid === sid);
  if (have?.out) return false;
  if (have && now.getTime() - Date.parse(have.at) < STALE) return true;
  await changeRow(db, key(id), (list: Device[] | undefined) => {
    const next = fresh(list ?? [], now).map((d) => ({ ...d }));
    const d = next.find((x) => x.sid === sid);
    if (d) Object.assign(d, { at: now.toISOString(), near: near || d.near });
    else next.push({ n: next.reduce((top, x) => Math.max(top, x.n), 0) + 1, sid, dev: device(ua), near, at: now.toISOString() });
    return next.slice(-40);
  });
  return true;
}

function ago(iso: string, now: Date): string {
  const mins = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (mins < 10) return 'Now';
  const [n, word] = mins < 60 ? [mins, 'minute'] : mins < 1440 ? [Math.floor(mins / 60), 'hour'] : [Math.floor(mins / 1440), 'day'];
  return `${n} ${word}${n === 1 ? '' : 's'} ago`;
}

export async function listDevices(db: any, id: string, mySid: string, now = new Date()) {
  const list = fresh((await readRow(db, key(id))) ?? [], now).filter((d) => !d.out);
  return list
    .sort((a, b) => Number(b.sid === mySid) - Number(a.sid === mySid) || b.at.localeCompare(a.at))
    .map((d) => ({ id: d.n, me: d.sid === mySid, phone: /iPhone|Android|iPad/.test(d.dev), dev: d.dev, near: d.near || 'Place unknown', when: d.sid === mySid ? 'Now' : ago(d.at, now) }));
}

const signOut = (db: any, id: string, which: (d: Device) => boolean) =>
  changeRow(db, key(id), (list: Device[] | undefined) => (list ?? []).map((d) => (which(d) ? { ...d, out: true } : d)));

export const signOutDevice = (db: any, id: string, n: number) => signOut(db, id, (d) => d.n === n);
export const signOutOthers = (db: any, id: string, mySid: string) => signOut(db, id, (d) => d.sid !== mySid);
export const forgetDevice = (db: any, id: string, sid: string) => signOut(db, id, (d) => d.sid === sid);
