// The main admin's read-only look at every chat, private ones included.
// Messages that were deleted or edited are shown as they were first written.

type Row = Record<string, any>;

/** Attachments are fetched through the review route, which checks who is asking. */
export const reviewUrl = (url: unknown, room: string): string => {
  const m = /^\/api\/(?:crew|admin\/chat)\/file\/(.+)$/.exec(String(url ?? ''));
  return m ? `/api/admin/chat/review?room=${room}&file=${encodeURIComponent(m[1].split('/').map(decodeURIComponent).join('/'))}` : '';
};

export function reviewView(convs: Row[], log: Row[], nameOf: (key: string) => string, room: string) {
  return convs.map((c) => {
    const people: string[] = c.all ? [] : (c.members ?? []).map(nameOf);
    const msgs = ((c.msgs ?? []) as Row[]).filter((m) => !m.sys).map((m) => {
      // The oldest saved copy is what was first written.
      const first = log.find((x) => x.conv === c.id && x.msg === m.id);
      const now = [...(m.img ?? []).map((i: Row) => ({ n: i.n, url: i.src })), ...(m.files ?? []).map((f: Row) => ({ n: f.n, url: f.url }))];
      const files = m.gone ? (first?.files ?? []) : now;
      return {
        id: m.id, who: nameOf(m.from), ts: m.ts,
        text: String((m.gone ? first?.text : m.text) ?? ''),
        was: !m.gone && first ? String(first.text ?? '') : undefined,
        state: m.gone ? 'deleted' : first ? 'edited' : '',
        files: files.map((f: Row) => ({ n: String(f.n ?? 'file'), url: reviewUrl(f.url, room) })),
      };
    });
    return {
      id: c.id,
      name: c.kind === 'dm' ? people.join(' and ') : String(c.name ?? 'Group'),
      kind: c.kind === 'dm' ? 'One-to-one' : 'Group',
      people,
      last: msgs.length ? msgs[msgs.length - 1].ts : 0,
      msgs,
    };
  }).filter((c) => c.msgs.length).sort((a, b) => b.last - a.last);
}
