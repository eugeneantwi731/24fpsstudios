import { describe, expect, it } from 'vitest';
import { issueToken, peekToken, useToken } from '../../src/lib/admin/tokens';
import { fakeDb } from './fakes';

const HOUR = 3600_000;
const at = (ms: number) => new Date(Date.UTC(2027, 0, 1) + ms);

describe('invite and reset links', () => {
  it('works once', async () => {
    const db = fakeDb();
    const raw = await issueToken(db, 'u1', 'reset', at(0));
    expect(await useToken(db, raw, 'reset', at(1))).toEqual({ adminId: 'u1' });
    expect(await useToken(db, raw, 'reset', at(2))).toBeNull();
  });
  it('stores only a hash', async () => {
    const db = fakeDb();
    const raw = await issueToken(db, 'u1', 'invite', at(0));
    expect(JSON.stringify(db.tables.account_tokens)).not.toContain(raw);
  });
  it('expires a reset after an hour and an invite after 7 days', async () => {
    const db = fakeDb();
    const reset = await issueToken(db, 'u1', 'reset', at(0));
    const invite = await issueToken(db, 'u1', 'invite', at(0));
    expect(await useToken(db, reset, 'reset', at(HOUR + 1000))).toBeNull();
    expect(await useToken(db, invite, 'invite', at(7 * 24 * HOUR + 1000))).toBeNull();
  });
  it('voids an older link when a new one is issued', async () => {
    const db = fakeDb();
    const first = await issueToken(db, 'u1', 'reset', at(0));
    await issueToken(db, 'u1', 'reset', at(1));
    expect(await useToken(db, first, 'reset', at(2))).toBeNull();
  });
  it('will not accept an invite link as a reset link', async () => {
    const db = fakeDb();
    const raw = await issueToken(db, 'u1', 'invite', at(0));
    expect(await useToken(db, raw, 'reset', at(1))).toBeNull();
  });
});

describe('looking at a link without spending it', () => {
  it('finds a live link and leaves it usable', async () => {
    const db = fakeDb();
    const raw = await issueToken(db, 'u1', 'invite', at(0));
    expect(await peekToken(db, raw, 'invite', at(1))).toEqual({ adminId: 'u1' });
    expect(await useToken(db, raw, 'invite', at(2))).toEqual({ adminId: 'u1' });
    expect(await peekToken(db, raw, 'invite', at(3))).toBeNull();
  });
});
