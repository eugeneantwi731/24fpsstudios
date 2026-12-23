import { describe, expect, it } from 'vitest';
import { dayGroup } from '../../src/lib/admin/day-group';

describe('grouping history by day', () => {
  const now = new Date(2027, 0, 20, 15, 0);
  it('names recent days and falls back to the month', () => {
    expect(dayGroup(new Date(2027, 0, 20, 0, 5), now)).toBe('Today');
    expect(dayGroup(new Date(2027, 0, 19, 23, 55), now)).toBe('Yesterday');
    expect(dayGroup(new Date(2027, 0, 15), now)).toBe('This week');
    expect(dayGroup(new Date(2026, 11, 30), now)).toBe('December 2026');
  });
});
