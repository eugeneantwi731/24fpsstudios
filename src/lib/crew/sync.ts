// Applies what one screen changed (before -> after) to the stored copy, so two people
// working at once do not undo each other. Lists of things with an id are merged entry by entry.

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const byId = (v: unknown): v is { id: unknown }[] => Array.isArray(v) && v.every((x) => isObj(x) && x.id !== undefined);

export function merge(current: any, base: any, next: any): any {
  if (same(base, next)) return current;
  if (byId(base) && byId(next) && byId(current)) {
    const was = new Map(base.map((x) => [x.id, x]));
    const is = new Map(next.map((x) => [x.id, x]));
    const out = current
      .filter((x) => !(was.has(x.id) && !is.has(x.id)))
      .map((x) => (is.has(x.id) && was.has(x.id) ? merge(x, was.get(x.id), is.get(x.id)) : x));
    for (const x of next) if (!was.has(x.id) && !out.some((y) => y.id === x.id)) out.push(structuredClone(x));
    return out;
  }
  if (isObj(base) && isObj(next) && isObj(current)) {
    const out: Record<string, unknown> = { ...current };
    for (const k of new Set([...Object.keys(base), ...Object.keys(next)])) {
      if (same(base[k], next[k])) continue;
      if (next[k] === undefined) delete out[k];
      else out[k] = merge(current[k], base[k], next[k]);
    }
    return out;
  }
  return structuredClone(next);
}
