// History rows in the shape the design's History screen draws.

const GO: Record<string, string> = {
  person: '#people', application: '#applications', member: '#team', submission: '#team',
  projects: '#projects', feed: '#feed', messages: '#messages', supporters: '#supporters', bts: '#bts',
};
const ZONE = 'Africa/Accra';

function show(v: unknown): string {
  const read = (x: any): string => {
    if (x === null || x === undefined || x === '') return '';
    if (typeof x === 'string') return x.startsWith('data:') ? 'A picture' : x.replace(/<[^>]*>/g, '').trim();
    if (typeof x === 'boolean') return x ? 'Yes' : 'No';
    if (Array.isArray(x)) return x.map(read).filter(Boolean).join(', ');
    if (typeof x === 'object') return read(x.title || x.name || x.subject || x.html || x.cap || x.caption || x.src || Object.values(x));
    return String(x);
  };
  const text = read(v);
  return !text ? 'Nothing' : text.length > 200 ? `${text.slice(0, 200)}…` : text;
}

const label = (field: string) => field.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const day = (at: Date) => Date.parse(at.toLocaleDateString('en-CA', { timeZone: ZONE }));

export function historyView(rows: any[], me: string, now = new Date()) {
  const people = [me];
  const entries = rows.map((r) => {
    const name = r.user_name || 'Someone';
    if (!people.includes(name)) people.push(name);
    const at = new Date(r.created_at);
    return {
      id: r.id as string,
      d: Math.round((day(now) - day(at)) / 86_400_000),
      t: at.toLocaleTimeString('en-US', { timeZone: ZONE, hour: 'numeric', minute: '2-digit' }),
      p: people.indexOf(name),
      sec: r.section as string,
      what: r.summary as string,
      key: `${r.item_type}:${r.item_id}`,
      diff: (r.diff ?? []).map((c: any) => [label(c.field), show(c.before), show(c.after)]),
      go: GO[r.item_type === 'store' ? String(r.item_id).split(':')[0] : r.item_type] ?? '#history',
      undone: !!r.undone_by,
      undid: !!r.undid,
      no: r.undoable || r.undone_by || r.undid ? '' : r.no_undo_reason || 'This change cannot be undone.',
    };
  });
  return { people, entries };
}
