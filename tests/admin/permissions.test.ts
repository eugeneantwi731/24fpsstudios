import { describe, expect, it } from 'vitest';
import { canDeleteContent, canManage, isAdmin } from '../../src/lib/admin/permissions';

describe('roles', () => {
  it('counts the main admin and admins as admins, not editors', () => {
    expect(isAdmin('main_admin')).toBe(true);
    expect(isAdmin('admin')).toBe(true);
    expect(isAdmin('editor')).toBe(false);
  });
  it('lets nobody else manage the main admin', () => {
    expect(canManage({ id: 'a', role: 'admin' }, { id: 'm', role: 'main_admin' })).toBe(false);
    expect(canManage({ id: 'm', role: 'main_admin' }, { id: 'a', role: 'admin' })).toBe(true);
  });
  it('lets admins manage people and editors nobody', () => {
    expect(canManage({ id: 'a', role: 'admin' }, { id: 'e', role: 'editor' })).toBe(true);
    expect(canManage({ id: 'e', role: 'editor' }, { id: 'f', role: 'editor' })).toBe(false);
  });
  it('stops editors deleting content', () => {
    expect(canDeleteContent('editor')).toBe(false);
    expect(canDeleteContent('admin')).toBe(true);
  });
});
