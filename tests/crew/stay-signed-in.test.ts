import { describe, expect, it } from 'vitest';
import { startSession } from '../../src/lib/crew/accounts';
import { createSession, LONG_SESSION, SHORT_SESSION, slide } from '../../src/lib/admin/sessions';

function store() {
  const rows = new Map<string, string>(), ttl = new Map<string, number | undefined>();
  return {
    rows, ttl,
    get: async (k: string) => rows.get(k) ?? null,
    put: async (k: string, v: string, o?: { expirationTtl?: number }) => { rows.set(k, v); ttl.set(k, o?.expirationTtl); },
    delete: async (k: string) => { rows.delete(k); },
  };
}
const account = { id: 'a1', sessionVersion: 1 } as any;
const later = () => Date.now() + 2 * 3600_000;

describe('a session in use does not run out', () => {
  it('starts the long time again for a kept Crew session', async () => {
    const kv = store(), key = `crew:session:${await startSession(kv, account, true)}`;
    kv.ttl.set(key, 1);
    expect(await slide(kv, key, later())).toBe(true);
    expect(kv.ttl.get(key)).toBe(LONG_SESSION);
    expect(JSON.parse(kv.rows.get(key)!)).toMatchObject({ id: 'a1', version: 1 });
  });

  it('starts the 12 hours again for a session that was not kept', async () => {
    const kv = store(), key = `session:${await createSession(kv, { id: 'u1', session_version: 1 }, false)}`;
    expect(await slide(kv, key, later())).toBe(false);
    expect(kv.ttl.get(key)).toBe(SHORT_SESSION);
  });

  it('writes at most once an hour', async () => {
    const kv = store(), key = `crew:session:${await startSession(kv, account, true)}`;
    expect(await slide(kv, key)).toBeNull();
  });

  it('keeps a session from before this, and leaves one that is gone', async () => {
    const kv = store();
    await kv.put('session:old', JSON.stringify({ userId: 'u1', version: 1 }));
    expect(await slide(kv, 'session:old')).toBe(true);
    expect(kv.ttl.get('session:old')).toBe(LONG_SESSION);
    expect(await slide(kv, 'session:none', later())).toBeNull();
  });
});
