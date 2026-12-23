import { describe, expect, it } from 'vitest';
// @ts-expect-error plain script
import { assertTestUrl, hashPassword } from '../../scripts/seed-test.mjs';
import { verifyPassword } from '../../src/lib/auth';

describe('seeding the test database', () => {
  it('refuses the live database, and no address at all', () => {
    expect(() => assertTestUrl('https://nxhtannzwwrlgfgdxnvw.supabase.co')).toThrow(/live/);
    expect(() => assertTestUrl(undefined)).toThrow();
    expect(() => assertTestUrl('https://amobntbbuwwgrlgnpndq.supabase.co')).not.toThrow();
  });
  it('makes a password the sign-in accepts', async () => {
    expect(await verifyPassword('a long test password', await hashPassword('a long test password'))).toBe(true);
  });
});
