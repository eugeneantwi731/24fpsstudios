// Report a problem or suggest something. Kept in one list; each report remembers who sent it.

const KINDS = ['bug', 'idea'];
const STATUS: Record<string, string> = {
  new: '',
  look: 'We are looking into it.',
  fixed: 'This is fixed. Thanks for telling us.',
  no: 'We read it, and we are not doing this for now.',
};

export interface Feedback {
  id: number; by: string; who: string; name: string; kind: string; text: string; shot: string | null;
  app: string; page: string; dev: string; ts: number; st: string; notes: { by: string; text: string; ts: number }[];
}
interface Person { id: string; name: string }

async function change<T>(db: any, edit: (list: Feedback[]) => { list: Feedback[]; out: T }): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: row, error } = await db.from('admin_store').select('data, version').eq('key', 'feedback').maybeSingle();
    if (error) throw new Error(error.message);
    const { list, out } = edit((row?.data as Feedback[] | undefined) ?? []);
    const next = { key: 'feedback', data: list, version: (row?.version ?? 0) + 1, updated_at: new Date().toISOString() };
    // Only writes over the copy that was read, so two reports sent at once are both kept.
    const written = row
      ? await db.from('admin_store').update(next).eq('key', 'feedback').eq('version', row.version).select('key')
      : await db.from('admin_store').insert(next).select('key');
    if (written.error && row) throw new Error(written.error.message);
    if (!written.error && written.data?.length !== 0) return out;
  }
  throw new Error('The feedback list kept changing. Please try again.');
}

export async function addFeedback(db: any, person: Person, input: any): Promise<Feedback> {
  const clean = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
  const text = clean(input?.text, 4000);
  if (text.length < 5) throw new Error('Say a little more.');
  const shot = String(input?.shot ?? '');
  return change(db, (list) => {
    const item: Feedback = {
      id: Math.max(Date.now(), ...list.map((x) => x.id + 1)), by: person.id, who: `s:${person.name}`, name: person.name,
      kind: KINDS.includes(input?.kind) ? input.kind : 'bug', text,
      shot: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(shot) && shot.length < 600_000 ? shot : null,
      app: clean(input?.app, 20) || 'Admin', page: clean(input?.page, 60), dev: clean(input?.dev, 80), ts: Date.now(), st: 'new', notes: [],
    };
    return { list: [item, ...list].slice(0, 300), out: item };
  });
}

export async function feedbackFor(db: any, userId: string, all: boolean): Promise<Feedback[]> {
  const { data: row, error } = await db.from('admin_store').select('data').eq('key', 'feedback').maybeSingle();
  if (error) throw new Error(error.message);
  const list = (row?.data as Feedback[] | undefined) ?? [];
  return all ? list : list.filter((x) => x.by === userId);
}

/** Null when there is no such report or status. */
export async function setFeedbackStatus(db: any, actor: Person, id: number, st: string, note: string): Promise<Feedback | null> {
  if (!(st in STATUS) || st === 'new') return null;
  return change(db, (list) => {
    let out: Feedback | null = null;
    const next = list.map((x) => (x.id !== id ? x : (out = { ...x, st, notes: [...x.notes, { by: actor.name, text: String(note ?? '').trim().slice(0, 1000) || STATUS[st], ts: Date.now() }] })));
    return { list: next, out };
  });
}
