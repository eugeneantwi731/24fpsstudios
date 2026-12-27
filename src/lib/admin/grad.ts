// Expected (or past) graduation, "YYYY-MM", for each member.

export async function setGrad(db: any, id: string, value: string): Promise<void> {
  if (value && !/^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(value)) return;
  const { data: row, error } = await db.from('admin_store').select('data, version').eq('key', 'grad').maybeSingle();
  if (error) throw new Error(error.message);
  const map: Record<string, string> = { ...(row?.data ?? {}) };
  if ((map[id] ?? '') === value) return;
  if (value) map[id] = value;
  else delete map[id];
  const next = { key: 'grad', data: map, version: (row?.version ?? 0) + 1, updated_at: new Date().toISOString() };
  const written = row ? await db.from('admin_store').update(next).eq('key', 'grad') : await db.from('admin_store').insert(next);
  if (written.error) throw new Error(written.error.message);
}
