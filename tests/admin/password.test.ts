import { describe, expect, it } from 'vitest';
import { setPassword, passwordError } from '../../src/lib/admin/password';
import { fakeDb } from './fakes';

describe('choosing a password', () => {
  it('needs 8 characters typed the same twice', () => {
    expect(passwordError('short', 'short')).toBe('Your password needs at least 8 characters.');
    expect(passwordError('longenough', 'longenougH')).toBe('The two passwords do not match.');
    expect(passwordError('longenough', 'longenough')).toBeNull();
  });
  it('signs out older sessions and clears the forced change', async () => {
    const db = fakeDb({ admin_users: [{ id: 'u1', session_version: 1, must_change_password: true }] });
    const user = await setPassword(db, 'u1', 'longenough');
    expect(user?.session_version).toBe(2);
    expect(db.tables.admin_users[0].must_change_password).toBe(false);
    expect(db.tables.admin_users[0].password_hash).toContain(':');
  });
});
