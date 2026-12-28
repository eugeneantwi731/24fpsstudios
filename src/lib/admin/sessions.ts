// Sign-in sessions, kept in Cloudflare KV. A session records the user's
// session_version; raising that number signs the person out everywhere.

import type { Role } from './permissions';

export interface KvStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  role: Role;
  mustChangePassword: boolean;
}

export const SHORT_SESSION = 12 * 3600;
/** Until they sign out: 400 days is the longest a browser keeps a cookie, and each use starts it again. */
export const LONG_SESSION = 400 * 86400;

const key = (token: string) => `session:${token}`;
const RENEW_AFTER = 3600_000;

/**
 * Starts a session's time again while it is in use, at most once an hour, so an open
 * app is not signed out. Answers whether it is a kept one, or null if nothing changed.
 */
export async function slide(kv: KvStore, name: string, now = Date.now()): Promise<boolean | null> {
  const raw = await kv.get(name);
  if (!raw) return null;
  const session = JSON.parse(raw);
  // A session from before the app noted the choice is kept, so nobody has to sign in again.
  const keep: boolean = session.keep ?? true;
  if (now - (session.at ?? 0) < RENEW_AFTER) return null;
  await kv.put(name, JSON.stringify({ ...session, keep, at: now }), { expirationTtl: keep ? LONG_SESSION : SHORT_SESSION });
  return keep;
}
export const slideSession = (kv: KvStore, token: string) => slide(kv, key(token));

export async function createSession(
  kv: KvStore,
  user: { id: string; session_version: number },
  persistent: boolean,
): Promise<string> {
  const token = crypto.randomUUID();
  await kv.put(key(token), JSON.stringify({ userId: user.id, version: user.session_version, keep: persistent, at: Date.now() }), {
    expirationTtl: persistent ? LONG_SESSION : SHORT_SESSION,
  });
  return token;
}

export async function readSession(kv: KvStore, token: string): Promise<{ userId: string; version: number } | null> {
  const raw = await kv.get(key(token));
  return raw ? JSON.parse(raw) : null;
}

export const destroySession = (kv: KvStore, token: string) => kv.delete(key(token));

/** The signed-in person as the database describes them now, or null. */
export async function resolveSession(db: any, kv: KvStore, token: string): Promise<SessionUser | null> {
  const session = await readSession(kv, token);
  if (!session) return null;
  const { data, error } = await db
    .from('admin_users')
    .select('id, username, name, role, session_version, must_change_password')
    .eq('id', session.userId)
    .maybeSingle();
  // An outage is not a sign-out: fail the request and keep the cookie.
  if (error) throw new Error(error.message);
  if (!data || data.session_version !== session.version) return null;
  return {
    id: data.id,
    username: data.username,
    name: data.name || data.username,
    role: data.role,
    mustChangePassword: Boolean(data.must_change_password),
  };
}
