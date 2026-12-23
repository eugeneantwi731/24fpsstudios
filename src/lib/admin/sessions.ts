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
export const LONG_SESSION = 30 * 86400;

const key = (token: string) => `session:${token}`;

export async function createSession(
  kv: KvStore,
  user: { id: string; session_version: number },
  persistent: boolean,
): Promise<string> {
  const token = crypto.randomUUID();
  await kv.put(key(token), JSON.stringify({ userId: user.id, version: user.session_version }), {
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
