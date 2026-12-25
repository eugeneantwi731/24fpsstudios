import { describe, expect, it } from 'vitest';
import { accessView, applyOp, check, emptyAccess, needsFor, setCoordinator } from '../src/lib/admin/access';

const boss = { id: 'a', name: 'Eugene', role: 'main_admin' as const };
const ed = { id: 'e', name: 'Samuel', role: 'editor' as const };
const people = [{ id: 'a', name: 'Eugene', role: 'main_admin' }, { id: 'e', name: 'Samuel', role: 'editor' }];
const now = Date.parse('2026-12-24T10:00:00Z');
const del = { act: 'delete' as const, area: 'Feed', item: 'Storyboard night' };

describe('who may do a locked action', () => {
  it('lets admins through and stops an editor who has not been given it', () => {
    expect(check(emptyAccess(), boss, [del], now).ok).toBe(true);
    expect(check(emptyAccess(), ed, [del], now)).toMatchObject({ ok: false, need: del });
  });

  it('spends a one-time grant, and only on that item', () => {
    let a = applyOp(emptyAccess(), ed, { op: 'ask', act: 'delete', area: 'Feed', item: 'Storyboard night', key: 'feed:Storyboard night', why: 'test' }, people, now);
    expect(() => applyOp(a, ed, { op: 'decide', id: a.reqs[0].id, state: 'yes', scope: 'once' }, people, now)).toThrow();
    a = applyOp(a, boss, { op: 'decide', id: a.reqs[0].id, state: 'yes', scope: 'once' }, people, now);
    expect(check(a, ed, [{ ...del, item: 'Another' }], now).ok).toBe(false);
    const first = check(a, ed, [del], now);
    expect(first.ok).toBe(true);
    expect(check(first.access, ed, [del], now).ok).toBe(false);
  });

  it('ends a section grant after its days, or when taken back', () => {
    let a = applyOp(emptyAccess(), ed, { op: 'ask', act: 'delete', area: 'Feed', item: 'X', key: 'feed:X' }, people, now);
    a = applyOp(a, boss, { op: 'decide', id: a.reqs[0].id, state: 'yes', scope: 'area', days: 7 }, people, now);
    expect(check(a, ed, [del], now).ok).toBe(true);
    expect(check(a, ed, [del], now + 8 * 86_400_000).ok).toBe(false);
    a = applyOp(a, boss, { op: 'takeback', id: a.grants[0].id }, people, now);
    expect(check(a, ed, [del], now).ok).toBe(false);
  });

  it('starts a Coordinator with publishing and applications, and takes both back', () => {
    let a = setCoordinator(emptyAccess(), 'e', true);
    expect(check(a, ed, [{ act: 'publish', area: 'Feed', item: 'x' }, { act: 'decide', area: 'Applications', item: 'y' }], now).ok).toBe(true);
    expect(check(a, ed, [del], now).ok).toBe(false);
    a = setCoordinator(a, 'e', false);
    expect(check(a, ed, [{ act: 'publish', area: 'Feed', item: 'x' }], now).ok).toBe(false);
  });

  it('keeps editors from giving themselves anything, and shows them only their own', () => {
    expect(() => applyOp(emptyAccess(), ed, { op: 'perm', who: 'Samuel', act: 'delete', on: true }, people, now)).toThrow();
    const a = applyOp(emptyAccess(), boss, { op: 'perm', who: '*', act: 'export', on: true }, people, now);
    expect(accessView(a, ed, people).perm).toEqual({ Samuel: { export: true } });
    expect(accessView(a, ed, people).log).toEqual([]);
  });
});

describe('what a saved list asks for', () => {
  const post = { id: 1, title: 'Storyboard night', status: 'draft' };
  it('asks to delete what went and to publish what became public', () => {
    expect(needsFor('feed', [post], [], [], now)).toEqual([del]);
    expect(needsFor('feed', [post], [{ ...post, status: 'published' }], [], now)).toEqual([{ act: 'publish', area: 'Feed', item: 'Storyboard night' }]);
    expect(needsFor('feed', [post], [{ ...post, title: 'Renamed' }], [], now)).toEqual([]);
    // Coming back from Trash is a restore, not a new publish.
    expect(needsFor('feed', [], [{ ...post, status: 'published' }], [{ kind: 'post', item: { id: 1 }, on: '2026-12-20' }], now)).toEqual([]);
  });
  it('asks to open or close a form, but lets a form past its date close', () => {
    const form = { id: 2, title: 'Jam', status: 'open', closeOn: '' };
    expect(needsFor('forms', [form], [{ ...form, status: 'closed' }], [], now)).toEqual([{ act: 'openclose', area: 'Forms', item: 'Jam' }]);
    expect(needsFor('forms', [{ ...form, closeOn: '2026-12-01' }], [{ ...form, closeOn: '2026-12-01', status: 'closed' }], [], now)).toEqual([]);
    expect(needsFor('forms', [{ ...form, status: 'draft' }], [form], [], now)).toEqual([{ act: 'publish', area: 'Forms', item: 'Jam' }]);
  });
  it('asks to restore before anything leaves Trash early', () => {
    const entry = { tid: 't1', kind: 'post', item: post, on: '2026-12-20' };
    expect(needsFor('trash', [entry], [], [], now)).toEqual([{ act: 'restore', area: 'Trash', item: 'Storyboard night' }]);
    expect(needsFor('trash', [{ ...entry, on: '2026-10-01' }], [], [], now)).toEqual([]);
  });
});

describe('matching what the screen called it', () => {
  const yes = (area: string, item: string) => {
    const a = applyOp(emptyAccess(), ed, { op: 'ask', act: 'delete', area, item, key: `${area}:${item}` }, people, now);
    return applyOp(a, boss, { op: 'decide', id: a.reqs[0].id, state: 'yes', scope: 'item' }, people, now);
  };
  it('names posts by their caption, shortened, and messages by their subject', () => {
    const post = { id: 1, type: 'post', caption: 'Behind the scenes of our new short film' };
    const need = needsFor('feed', [post], [], [], now);
    expect(check(yes('Feed', 'Behind the scenes of…'), ed, need, now).ok).toBe(true);
    const mail = { id: 2, name: 'Ama', subject: 'Workshop dates' };
    expect(check(yes('Messages', 'Workshop dates'), ed, needsFor('messages', [mail], [], [], now), now).ok).toBe(true);
    expect(check(yes('Feed', 'Behind'), ed, need, now).ok).toBe(false);
  });
});
