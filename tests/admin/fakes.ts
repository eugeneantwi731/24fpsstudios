// In-memory stand-ins for the two services the admin rules talk to.

export function fakeKv() {
  const store = new Map<string, string>();
  const ttls: number[] = [];
  return {
    ttls,
    async get(key: string) { return store.get(key) ?? null; },
    async put(key: string, value: string, opts?: { expirationTtl?: number }) {
      store.set(key, value);
      if (opts?.expirationTtl) ttls.push(opts.expirationTtl);
    },
    async delete(key: string) { store.delete(key); },
  };
}

type Row = Record<string, any>;

export function fakeDb(tables: Record<string, Row[]> = {}) {
  let next = 1;
  return {
    tables,
    from(name: string) {
      const rows = (tables[name] ??= []);
      const filters: ((r: Row) => boolean)[] = [];
      let op: 'select' | 'update' | 'delete' | 'insert' = 'select';
      let patch: Row = {};
      let inserted: Row[] = [];
      let sort: { col: string; asc: boolean } | null = null;
      const run = () => {
        if (op === 'insert') return inserted;
        let hit = rows.filter((r) => filters.every((f) => f(r)));
        if (op === 'update') hit.forEach((r) => Object.assign(r, patch));
        if (op === 'delete') tables[name] = rows.filter((r) => !hit.includes(r));
        if (sort) {
          const { col, asc } = sort;
          hit = [...hit].sort((a, b) => (a[col] > b[col] ? 1 : -1) * (asc ? 1 : -1));
        }
        return hit;
      };
      const q: any = {
        select: () => q,
        insert(value: Row | Row[]) {
          op = 'insert';
          inserted = [value].flat().map((v) => ({ id: `id${next}`, created_at: next++, ...v }));
          rows.push(...inserted);
          return q;
        },
        update(value: Row) { op = 'update'; patch = value; return q; },
        delete() { op = 'delete'; return q; },
        eq(col: string, v: unknown) { filters.push((r) => r[col] === v); return q; },
        neq(col: string, v: unknown) { filters.push((r) => r[col] !== v); return q; },
        is(col: string, v: unknown) { filters.push((r) => (r[col] ?? null) === v); return q; },
        gt(col: string, v: any) { filters.push((r) => r[col] > v); return q; },
        order(col: string, o?: { ascending?: boolean }) { sort = { col, asc: o?.ascending ?? true }; return q; },
        single: async () => ({ data: run()[0] ?? null, error: null }),
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (ok: any, bad: any) => Promise.resolve({ data: run(), error: null }).then(ok, bad),
      };
      return q;
    },
  };
}
