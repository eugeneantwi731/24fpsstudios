export interface Change {
  field: string;
  before: unknown;
  after: unknown;
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');

/**
 * The fields of `next` that differ from what was saved. A field that was never
 * saved and still holds its default is not a change.
 */
export function diff(saved: object, next: object, defaults: object = {}): Change[] {
  const was = saved as Record<string, unknown>;
  const fallback = defaults as Record<string, unknown>;
  return Object.entries(next)
    .filter(([field, value]) => !same(field in was ? was[field] : fallback[field], value))
    .map(([field, value]) => ({ field, before: was[field] ?? null, after: value }));
}
