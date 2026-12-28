// The notification a new chat message puts on the other people's phones, with room to answer in it.

type Row = Record<string, any>;
export interface Note { title: string; body: string; url: string; conv: number }

/** Each person is one request to their browser's push service, and a single save may only make so many. */
const MOST = 30;

const words = (m: Row) => String(m.text ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
  || (m.poll ? '📊 Poll' : m.event ? '📅 Event' : (m.img ?? []).length ? '📷 Photo' : attached(m.files?.[0]?.n));

// A notification holds words only, so an emoji stands in for the icon.
function attached(name: unknown): string {
  if (!name) return 'New message';
  const voice = /Voice note (\d+)m(\d+)s/.exec(String(name));
  if (voice) return `🎤 Voice note ${Number(voice[1])}:${voice[2]}`;
  return /\.(mp4|mov|webm)$/i.test(String(name)) ? '🎥 Video' : `📎 ${name}`;
}

/** Who is told what. `everyone` is who an everyone-group reaches. */
export function chatNotes(sent: { conv: Row; msgs: Row[] }[], me: string, name: string, everyone: string[]): { to: string; note: Note }[] {
  const out: { to: string; note: Note }[] = [];
  for (const { conv, msgs } of sent) {
    const last = msgs.filter((m) => m.from === me && !m.sys && !m.gone).at(-1);
    if (!last) continue;
    const note = { title: conv.kind === 'dm' ? name : `${name} · ${conv.name}`, body: words(last).slice(0, 140), url: '/#messages', conv: conv.id };
    for (const to of (conv.all ? everyone : conv.members ?? []) as string[]) {
      const quiet = (conv.muted ?? []).includes(to) && !(conv.mutedTill?.[to] <= Date.now());
      if (to !== me && !quiet && !(conv.left ?? []).includes(to)) out.push({ to, note });
    }
  }
  return out.slice(0, MOST);
}
